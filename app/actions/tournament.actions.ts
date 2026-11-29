'use server'

import { revalidatePath } from "next/cache"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { createClient } from "@/lib/supabase/server"
import { getPlanEntitlements, getTournamentEntitlements, planLimitMessage } from "@/lib/plans"

interface SaveTournamentInput {
    tournament_id?: string
    name: string
    slug: string
    game_id: string
    status_code: string
    format?: string
    platform?: string
    cashprize?: number
    prix_entree?: string
    nb_rosters?: number
    checkin_enabled?: boolean
    checkin_start_at?: Date | null
    checkin_end_at?: Date | null
    start_at?: Date | null
    end_at?: Date | null
    registration_start_at?: Date | null
    registration_end_at?: Date | null
}

// Add et update
export async function saveTournament(data: SaveTournamentInput) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Non authentifié." };

    try {
        const { tournament_id, ...tournamentData } = data;
        const existingTournament = await prisma.tournaments.findUnique({
            where: tournament_id ? { id: tournament_id } : { slug: data.slug },
            include: {
                tournaments_members: {
                    where: { user_id: user.id },
                    select: { user_id: true, role_code: true },
                },
            },
        });
        if (existingTournament && existingTournament.tournaments_members.length === 0) {
            return { success: false, message: "Ce tournoi ne vous appartient pas." };
        }
        if (existingTournament?.deleted) {
            return { success: false, message: "Ce tournoi est archivé et ne peut plus être modifié." };
        }
        if (
            existingTournament &&
            !["ADMIN", "OWNER"].includes(existingTournament.tournaments_members[0].role_code.toUpperCase())
        ) {
            return { success: false, message: "Seul un administrateur peut modifier ce tournoi." };
        }

        if (tournament_id) {
            const conflictingTournament = await prisma.tournaments.findUnique({
                where: { slug: data.slug },
                select: { id: true },
            });
            if (conflictingTournament && conflictingTournament.id !== tournament_id) {
                return { success: false, message: "Ce slug est déjà utilisé par un autre tournoi." };
            }
        }

        const entitlements = await getPlanEntitlements(user.id, "organizer");
        if ((data.nb_rosters ?? 0) > entitlements.teamsPerTournament) {
            return {
                success: false,
                message: planLimitMessage("Équipes par tournoi", entitlements.teamsPerTournament, "organizer"),
            };
        }
        const isActive = !["FINISHED", "COMPLETED", "CANCELLED"].includes(data.status_code);
        if (isActive) {
            const activeTournamentCount = await prisma.tournaments.count({
                where: {
                    deleted: false,
                    status_code: { notIn: ["FINISHED", "COMPLETED", "CANCELLED"] },
                    ...(existingTournament ? { id: { not: existingTournament.id } } : {}),
                    tournaments_members: {
                        some: { user_id: user.id, role_code: { in: ["ADMIN", "OWNER"] } },
                    },
                },
            });
            if (activeTournamentCount >= entitlements.activeTournaments) {
                return {
                    success: false,
                    message: planLimitMessage("Tournois actifs", entitlements.activeTournaments, "organizer"),
                };
            }
        }

        const tournament = await prisma.$transaction(async (tx) => {
            const saved = tournament_id
                ? await tx.tournaments.update({
                    where: { id: tournament_id },
                    data: tournamentData,
                })
                : await tx.tournaments.upsert({
                    where: { slug: data.slug },
                    create: tournamentData,
                    update: tournamentData,
                });

            // S'assurer que le créateur est membre OWNER
            await tx.tournaments_members.upsert({
                where: {
                    user_id_tournament_id: {
                        user_id: user.id,
                        tournament_id: saved.id
                    }
                },
                create: {
                    user_id: user.id,
                    tournament_id: saved.id,
                    role_code: "ADMIN"
                },
                update: {}
            });

            return saved;
        });

        revalidatePath(`/dashboard/tournaments/${tournament.id}`);
        revalidatePath(`/dashboard/tournaments/${tournament.slug}/edit`);
        revalidatePath(`/tournaments/${tournament.slug}`);

        return {
            success: true,
            message: "Tournoi sauvegardé avec succès.",
            tournament: { id: tournament.id, slug: tournament.slug },
        };
    } catch (error) {
        console.error("Erreur saveTournament:", error);
        return { success: false, message: "Impossible de save le tournoi." };
    }
}

export async function archiveTournament(tournamentId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, message: "Non authentifié." }

    try {
        const tournament = await prisma.tournaments.findFirst({
            where: {
                id: tournamentId,
                deleted: false,
                tournaments_members: {
                    some: {
                        user_id: user.id,
                        role_code: { in: ["ADMIN", "OWNER"] },
                    },
                },
            },
            select: { id: true, slug: true },
        })

        if (!tournament) {
            return { success: false, message: "Tournoi introuvable ou droits insuffisants." }
        }

        await prisma.tournaments.update({
            where: { id: tournament.id },
            data: { deleted: true },
        })

        revalidatePath("/dashboard/tournaments")
        revalidatePath(`/dashboard/tournaments/${tournament.slug}`)
        revalidatePath(`/dashboard/tournaments/${tournament.slug}/edit`)
        revalidatePath(`/tournaments/${tournament.slug}`)
        return { success: true, message: "Tournoi archivé. Vous pouvez maintenant en créer un autre." }
    } catch (error) {
        console.error("Erreur archiveTournament:", error)
        return { success: false, message: "Impossible d'archiver le tournoi." }
    }
}

export async function reactivateTournament(tournamentId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, message: "Non authentifié." }

    try {
        const tournament = await prisma.tournaments.findFirst({
            where: {
                id: tournamentId,
                deleted: true,
                tournaments_members: {
                    some: {
                        user_id: user.id,
                        role_code: { in: ["ADMIN", "OWNER"] },
                    },
                },
            },
            select: { id: true, slug: true, status_code: true, nb_rosters: true },
        })

        if (!tournament) {
            return { success: false, message: "Tournoi archivé introuvable ou droits insuffisants." }
        }

        const entitlements = await getPlanEntitlements(user.id, "organizer")
        if ((tournament.nb_rosters ?? 0) > entitlements.teamsPerTournament) {
            return {
                success: false,
                message: planLimitMessage("Équipes par tournoi", entitlements.teamsPerTournament, "organizer"),
            }
        }

        const isActive = !["FINISHED", "COMPLETED", "CANCELLED"].includes(tournament.status_code)
        if (isActive) {
            const activeTournamentCount = await prisma.tournaments.count({
                where: {
                    deleted: false,
                    status_code: { notIn: ["FINISHED", "COMPLETED", "CANCELLED"] },
                    tournaments_members: {
                        some: { user_id: user.id, role_code: { in: ["ADMIN", "OWNER"] } },
                    },
                },
            })

            if (activeTournamentCount >= entitlements.activeTournaments) {
                return {
                    success: false,
                    message: planLimitMessage("Tournois actifs", entitlements.activeTournaments, "organizer"),
                }
            }
        }

        const result = await prisma.tournaments.updateMany({
            where: { id: tournament.id, deleted: true },
            data: { deleted: false },
        })
        if (result.count === 0) {
            return { success: false, message: "Ce tournoi a déjà été réactivé." }
        }

        revalidatePath("/dashboard/tournaments")
        revalidatePath(`/dashboard/tournaments/${tournament.slug}`)
        revalidatePath(`/dashboard/tournaments/${tournament.slug}/edit`)
        revalidatePath(`/tournaments/${tournament.slug}`)
        return { success: true, message: "Tournoi réactivé avec succès." }
    } catch (error) {
        console.error("Erreur reactivateTournament:", error)
        return { success: false, message: "Impossible de réactiver le tournoi." }
    }
}

interface SaveTournamentMember {
    user_id: string
    tournament_id: string
    role_code: string
}

export async function saveTournamentMember(data: SaveTournamentMember) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Non authentifié." };

    try {
        const entitlements = await getTournamentEntitlements(user.id, data.tournament_id);
        if (data.role_code.toUpperCase() === "CASTER" && !entitlements.sponsorsAndCasters) {
            return {
                success: false,
                message: "L'ajout de casters est réservé aux offres Organizer Plus et Pro : /dashboard/billing?category=organizer",
            };
        }

        if (data.role_code.toUpperCase() === "ARBITER") {
            const existingMember = await prisma.tournaments_members.findUnique({
                where: { user_id_tournament_id: data },
                select: { user_id: true, role_code: true },
            });
            if (existingMember?.role_code !== "ARBITER") {
                const refereeCount = await prisma.tournaments_members.count({
                    where: { tournament_id: data.tournament_id, role_code: "ARBITER" },
                });
                if (refereeCount >= entitlements.referees) {
                    return {
                        success: false,
                        message: planLimitMessage("Arbitres par tournoi", entitlements.referees, "organizer"),
                    };
                }
            }
        }

        await prisma.tournaments_members.upsert({
            where: {
                user_id_tournament_id: data
            },
            create: {
                ...data,
            },
            update: {
                role_code: data.role_code,
            }
        });

        return { success: true, message: "Membre sauvegardé avec succès." };
    } catch (error) {
        console.error("Erreur saveTournamentMember:", error);
        return { success: false, message: "Impossible de save le membre du club." };
    }
}

interface RemoveTournamentMemberInput {
    user_id: string
    tournament_id: string
}

export async function removeTournamentMember(data: RemoveTournamentMemberInput) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Non authentifié." };

    try {
        // 1. Récupérer le rôle de l'utilisateur connecté (celui qui effectue l'action)
        const actorMembership = await prisma.tournaments_members.findUnique({
            where: {
                user_id_tournament_id: {
                    user_id: user.id,
                    tournament_id: data.tournament_id,
                },
            },
        });

        const actorRole = actorMembership?.role_code?.toUpperCase();

        // Vérifier si l'utilisateur connecté est un administrateur ou le propriétaire
        if (actorRole !== "ADMIN" && actorRole !== "OWNER") {
            return { success: false, message: "Seul un administrateur peut supprimer un membre." };
        }

        // 2. Récupérer le rôle du membre cible à supprimer
        const targetMembership = await prisma.tournaments_members.findUnique({
            where: {
                user_id_tournament_id: data,
            },
        });

        if (!targetMembership) {
            return { success: false, message: "Membre introuvable." };
        }

        // Empêcher la suppression d'un propriétaire (rôle OWNER)
        if (targetMembership.role_code?.toUpperCase() === "OWNER") {
            return { success: false, message: "Impossible de supprimer le propriétaire du tournoi." };
        }

        // 3. Procéder à la suppression
        await prisma.tournaments_members.delete({
            where: {
                user_id_tournament_id: data,
            },
        });

        revalidatePath(`/dashboard/tournaments/${data.tournament_id}`);
        return { success: true, message: "Membre du tournoi supprimé avec succès." };
    } catch (error) {
        console.error("Erreur removeTournamentMember:", error);
        return { success: false, message: "Impossible de supprimer le membre du tournoi." };
    }
}

interface GetTournamentsFilters {
    query?: string;
    statusFilter?: string;
    gameFilter?: string;
    archived?: boolean;
}

async function getDatabaseUserId(userId: string, email?: string) {
    if (!email) return userId;

    const profile = await prisma.users.findUnique({
        where: { email },
        select: { id: true },
    });
    return profile?.id ?? userId;
}

export async function getTournaments(myTournaments: boolean, filters?: GetTournamentsFilters) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (myTournaments && !user) {
        return { success: false, message: "Non authentifié.", tournaments: [] };
    }

    try {
        const databaseUserId = myTournaments && user
            ? await getDatabaseUserId(user.id, user.email)
            : null;
        const where: Prisma.tournamentsWhereInput = {
            deleted: myTournaments && filters?.archived ? true : false,
        };

        if (filters?.query) {
            where.OR = [
                { name: { contains: filters.query, mode: "insensitive" } },
                { game: { is: { name: { contains: filters.query, mode: "insensitive" } } } },
            ];
        }

        if (filters?.statusFilter) {
            where.status_code = filters.statusFilter;
        }

        if (filters?.gameFilter) {
            where.game = {
                is: { name: { equals: filters.gameFilter, mode: "insensitive" } },
            };
        }

        if (databaseUserId) {
            where.tournaments_members = {
                some: {
                    user_id: databaseUserId
                }
            };
        }

        const tournaments = await prisma.tournaments.findMany({
            where,
            orderBy: { start_at: "desc" },
            include: {
                tournament_statuses: true,
                game: true,
                _count: {
                    select: {
                        tournaments_registrations: true,
                        tournament_streams: true,
                    },
                },
            },
        });

        return {
            success: true,
            message: "Tournois récupérés avec succès.",
            tournaments
        };
    } catch (error: unknown) {
        console.error("Erreur getTournaments:", error);
        return { success: false, message: "Impossible d'afficher les tournois.", tournaments: [] };
    }
}

export async function getGameListFromTournaments() {
    try {
        const gamesList = await prisma.tournaments.findMany({
            select: { game: true },
            distinct: ["game_id"], // Ensure distinct matches your relation scalar if needed
            where: {
                deleted: false,
                game: {
                    isNot: null, // Checks that the related record exists
                },
            },
        });
        return {
            success: true,
            message: "Affichage des jeux avec succès.",
            games: gamesList
        };
    } catch (error) {
        console.error("Erreur getGameListFromTournaments:", error);
        return { success: false, message: "Impossible d'afficher les jeux.", games: [] };
    }
}

export async function getTournamentDetail(id?: string, slug: string = '') {
    try {
        // Si l'id est vide, une chaîne vide, ou invalide, on évite de faire planter Prisma
        const hasValidId = id && id.trim() !== "";
        const hasValidSlug = slug && slug.trim() !== "";

        if (!hasValidId && !hasValidSlug) {
            return null;
        }

        const tournamentData = await prisma.tournaments.findFirst({
            where: {
                ...(hasValidId ? { id } : { slug }),
                deleted: false,
            },
            include: {
                game: true,
                tournament_statuses: true,
                tournaments_registrations: {
                    include: {
                        rosters: {
                            include: {
                                rosters_members: {
                                    include: {
                                        users: true,
                                    },
                                },
                            },
                        },
                        tournament_registration_statuses: true,
                    },
                },
                tournament_streams: true,
                tournaments_members: {
                    include: {
                        users: true,
                        tournament_member_roles: true,
                    }
                },
                tournaments_stages: {
                    include: {
                        tournament_stage_types: true,
                        bo_options: true,
                        tournament_stage_statuses: true,
                        tournaments_matches: {
                            include: {
                                match_statuses: true,
                                rosters_tournaments_matches_roster1_idTorosters: true,
                                rosters_tournaments_matches_roster2_idTorosters: true,
                            },
                        },
                    },
                },
                tournament_sponsors: {
                    include: {
                        sponsors: true,
                    },
                },
                tournament_prizes: true,
            },
        });

        return tournamentData;
    } catch (error) {
        console.error("Error fetching tournament detail:", error);
        return null;
    }
}

export type TournamentDetail = Prisma.tournamentsGetPayload<{
    include: {
        game: true,
        tournament_statuses: true,
        tournament_prizes: true,
        tournaments_registrations: {
            include: {
                rosters: {
                    include: { rosters_members: { include: { users: true } } }
                },
                tournament_registration_statuses: true
            }
        },
        tournament_streams: true,
        tournaments_members: {
            include: { users: true; tournament_member_roles: true }
        },
        tournaments_stages: {
            include: {
                tournament_stage_types: true,
                bo_options: true,
                tournament_stage_statuses: true,
                tournaments_matches: {
                    include: {
                        match_statuses: true,
                        rosters_tournaments_matches_roster1_idTorosters: true,
                        rosters_tournaments_matches_roster2_idTorosters: true
                    }
                }
            }
        },
        tournament_sponsors: { include: { sponsors: true } }
    }
}>;

export async function resetTournament(tournamentId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, message: "Non authentifié." }

    try {
        // 1. Récupérer toutes les étapes associées au tournoi
        const stages = await prisma.tournaments_stages.findMany({
            where: { tournament_id: tournamentId },
            select: { id: true }
        })

        const stageIds = stages.map((s) => s.id)

        // 2. Supprimer tous les matchs liés à ces étapes
        if (stageIds.length > 0) {
            await prisma.tournaments_matches.deleteMany({
                where: {
                    stage_id: { in: stageIds }
                }
            })

            // 3. Réinitialiser le statut des étapes à "PENDING"
            await prisma.tournaments_stages.updateMany({
                where: { tournament_id: tournamentId },
                data: { status_code: "PENDING" }
            })
        }

        // 4. (Optionnel) Réinitialiser le statut du tournoi s'il était en cours
        await prisma.tournaments.update({
            where: { id: tournamentId },
            data: { status_code: "ONGOING" }
        })

        revalidatePath(`/dashboard/tournaments/${tournamentId}`)
        return { success: true, message: "Le tournoi a été réinitialisé avec succès !" }
    } catch (error) {
        console.error("Erreur resetTournament:", error)
        return { success: false, message: "Erreur lors de la réinitialisation du tournoi." }
    }
}

export async function getTournamentsByUser() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, message: "Non authentifié." }

    try {
        const databaseUserId = await getDatabaseUserId(user.id, user.email)

        const tournaments = await prisma.tournaments.findMany({
            where: {
                deleted: false,
                tournaments_members: {
                    some: { user_id: databaseUserId },
                },
            },
            include: {
                tournaments_stages: {
                    include: {
                        tournaments_matches: {
                            include: {
                                rosters_tournaments_matches_roster1_idTorosters: true,
                                rosters_tournaments_matches_roster2_idTorosters: true,
                            },
                        },
                    },
                },
            },
        })
        return {
            success: true,
            message: "Affichage des tournois avec succès.",
            tournaments
        };
    } catch (error) {
        console.error("Erreur resetTournament:", error)
        return { success: false, message: "Erreur lors de la réinitialisation du tournoi." }
    }
} 