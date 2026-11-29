'use server'

import { prisma } from "@/lib/prisma"
import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { getTournamentEntitlements, planLimitMessage } from "@/lib/plans"

const rosterIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value)
}

function getRosterId(value: unknown): string | null {
    if (!isRecord(value) || typeof value.id !== "string" || !rosterIdPattern.test(value.id)) {
        return null
    }

    return value.id
}

function getBracketSeedOrder(size: number): number[] {
    let order = [1, 2]

    while (order.length < size) {
        const nextSize = order.length * 2
        order = order.flatMap((seed) => [seed, nextSize + 1 - seed])
    }

    return order
}

interface SaveTournamentStageInput {
    id?: string | null
    tournament_id: string
    name: string
    type_code: string
    status_code: string
    nb_team: number
    bo_code: string
}

// Add et update sécurisés
export async function saveTournamentStage(data: SaveTournamentStageInput) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Non authentifié." };

    try {
        const entitlements = await getTournamentEntitlements(user.id, data.tournament_id);
        if (data.nb_team > entitlements.teamsPerTournament) {
            return {
                success: false,
                message: planLimitMessage("Équipes par tournoi", entitlements.teamsPerTournament, "organizer"),
            };
        }

        if (data.id) {
            // Mise à jour (Update) si un ID existe
            await prisma.tournaments_stages.update({
                where: { id: data.id },
                data: {
                    name: data.name,
                    type_code: data.type_code,
                    status_code: data.status_code,
                    nb_team: data.nb_team,
                    bo_code: data.bo_code
                }
            });
        } else {
            const stageCount = await prisma.tournaments_stages.count({
                where: { tournament_id: data.tournament_id },
            });
            if (stageCount >= entitlements.tournamentStages) {
                return {
                    success: false,
                    message: planLimitMessage("Phases par tournoi", entitlements.tournamentStages, "organizer"),
                };
            }

            // Création (Create) si aucun ID n'est fourni
            await prisma.tournaments_stages.create({
                data: {
                    tournament_id: data.tournament_id,
                    name: data.name,
                    type_code: data.type_code,
                    status_code: data.status_code,
                    nb_team: data.nb_team,
                    bo_code: data.bo_code
                }
            });
        }

        revalidatePath(`/dashboard/tournaments/${data.tournament_id}`)
        return { success: true, message: "Étape du tournoi sauvegardée avec succès." };
    } catch (error) {
        console.error("Erreur saveTournamentStage:", error);
        return { success: false, message: "Impossible de sauvegarder l'étape du tournoi." };
    }
}

export async function removeTournamentStage(id: string, tournamentId?: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Non authentifié." };

    try {
        await prisma.tournaments_stages.delete({
            where: { id },
        });

        if (tournamentId) {
            revalidatePath(`/dashboard/tournaments/${tournamentId}`)
        }
        return { success: true, message: "Étape supprimée avec succès." };
    } catch (error) {
        console.error("Erreur removeTournamentStage:", error);
        return { success: false, message: "Impossible de supprimer l'étape du tournoi." };
    }
}

interface GenerateMatchesInput {
    stageId: string
    tournamentId: string
    type: "ROUND_ROBIN" | "BRACKET"
    data: unknown // Soit l'objet des poules { "Poule A": [rosters] }, soit le tableau des seeds [rosters]
}

export async function generateStageMatches({ stageId, tournamentId, type, data }: GenerateMatchesInput) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, message: "Non authentifié." }

    try {
        if (type !== "ROUND_ROBIN" && type !== "BRACKET") {
            return { success: false, message: "Type de génération invalide." }
        }

        const memberUserIds = new Set([user.id])
        if (user.email) {
            const profile = await prisma.users.findFirst({
                where: { email: { equals: user.email, mode: "insensitive" } },
                select: { id: true },
            })
            if (profile) memberUserIds.add(profile.id)
        }

        const stage = await prisma.tournaments_stages.findFirst({
            where: {
                id: stageId,
                tournament_id: tournamentId,
                tournaments: {
                    tournaments_members: {
                        some: {
                            user_id: { in: [...memberUserIds] },
                            role_code: { in: ["ADMIN", "OWNER"] },
                        },
                    },
                },
            },
            select: { id: true, type_code: true },
        })

        if (!stage) {
            return { success: false, message: "Étape introuvable ou droits insuffisants." }
        }

        const stageType = stage.type_code.toUpperCase()
        const isRoundRobinStage =
            stageType.includes("ROUND_ROBIN") || stageType.includes("GROUP") || stageType.includes("POOLS")
        const isBracketStage =
            stageType.includes("BRACKET") || stageType.includes("ELIMINATION")

        if (
            (type === "ROUND_ROBIN" && !isRoundRobinStage) ||
            (type === "BRACKET" && !isBracketStage)
        ) {
            return { success: false, message: "Le format choisi ne correspond pas à cette étape." }
        }

        const roundRobinMatches: {
            stage_id: string
            roster1_id: string
            roster2_id: string
            status_code: string
            group_name: string
            round_number: number
        }[] = []
        const bracketSeeds: string[] = []
        const selectedRosterIds = new Set<string>()

        if (type === "ROUND_ROBIN") {
            if (!isRecord(data)) {
                return { success: false, message: "La répartition des poules est invalide." }
            }

            for (const [poolName, poolData] of Object.entries(data)) {
                if (!poolName.trim() || !Array.isArray(poolData)) {
                    return { success: false, message: "Le nom ou le contenu d'une poule est invalide." }
                }

                const poolRosterIds: string[] = []
                for (const roster of poolData) {
                    const rosterId = getRosterId(roster)
                    if (!rosterId) {
                        return { success: false, message: "Une équipe sélectionnée est invalide." }
                    }
                    if (selectedRosterIds.has(rosterId)) {
                        return { success: false, message: "Une équipe ne peut apparaître que dans une seule poule." }
                    }

                    selectedRosterIds.add(rosterId)
                    poolRosterIds.push(rosterId)
                }

                for (let i = 0; i < poolRosterIds.length; i++) {
                    for (let j = i + 1; j < poolRosterIds.length; j++) {
                        roundRobinMatches.push({
                            stage_id: stageId,
                            roster1_id: poolRosterIds[i],
                            roster2_id: poolRosterIds[j],
                            status_code: "SCHEDULED",
                            group_name: poolName,
                            round_number: 1,
                        })
                    }
                }
            }

            if (roundRobinMatches.length === 0) {
                return { success: false, message: "Placez au moins deux équipes dans une même poule." }
            }
        } else {
            if (!Array.isArray(data) || data.length < 2) {
                return { success: false, message: "Sélectionnez au moins deux équipes pour le bracket." }
            }

            for (const roster of data) {
                const rosterId = getRosterId(roster)
                if (!rosterId) {
                    return { success: false, message: "Une équipe sélectionnée est invalide." }
                }
                if (selectedRosterIds.has(rosterId)) {
                    return { success: false, message: "Chaque équipe ne peut être sélectionnée qu'une fois." }
                }

                selectedRosterIds.add(rosterId)
                bracketSeeds.push(rosterId)
            }
        }

        const confirmedRegistrations = await prisma.tournaments_registrations.findMany({
            where: {
                tournament_id: tournamentId,
                status_code: "CONFIRMED",
                roster_id: { in: [...selectedRosterIds] },
            },
            select: { roster_id: true },
        })
        if (confirmedRegistrations.length !== selectedRosterIds.size) {
            return {
                success: false,
                message: "Certaines équipes ne sont plus inscrites ou confirmées dans ce tournoi.",
            }
        }

        await prisma.$transaction(async (tx) => {
            await tx.tournaments_matches.deleteMany({
                where: { stage_id: stageId },
            })

            if (type === "ROUND_ROBIN") {
                await tx.tournaments_matches.createMany({ data: roundRobinMatches })
            } else {
                const bracketSize = 2 ** Math.ceil(Math.log2(bracketSeeds.length))
                const seededRosterIds = getBracketSeedOrder(bracketSize)
                    .map((seedNumber) => bracketSeeds[seedNumber - 1] ?? null)
                const totalRounds = Math.log2(bracketSize)
                const baseCreatedAt = new Date()

                type BracketMatch = {
                    winnerRosterId: string | null
                    hasEntrants: boolean
                    resolved: boolean
                }
                let previousRound: BracketMatch[] = []

                for (let round = 1; round <= totalRounds; round++) {
                    const matchesInRound = bracketSize / (2 ** round)
                    const currentRound: BracketMatch[] = []

                    for (let matchIndex = 0; matchIndex < matchesInRound; matchIndex++) {
                        let roster1Id: string | null = null
                        let roster2Id: string | null = null
                        let firstFeederHasEntrants: boolean
                        let secondFeederHasEntrants: boolean
                        let feedersResolved = true

                        if (round === 1) {
                            roster1Id = seededRosterIds[matchIndex * 2] ?? null
                            roster2Id = seededRosterIds[matchIndex * 2 + 1] ?? null
                            firstFeederHasEntrants = Boolean(roster1Id)
                            secondFeederHasEntrants = Boolean(roster2Id)
                        } else {
                            const previousMatch1 = previousRound[matchIndex * 2]
                            const previousMatch2 = previousRound[matchIndex * 2 + 1]
                            roster1Id = previousMatch1?.resolved ? previousMatch1.winnerRosterId : null
                            roster2Id = previousMatch2?.resolved ? previousMatch2.winnerRosterId : null
                            firstFeederHasEntrants = previousMatch1?.hasEntrants ?? false
                            secondFeederHasEntrants = previousMatch2?.hasEntrants ?? false
                            feedersResolved = (previousMatch1?.resolved ?? true) && (previousMatch2?.resolved ?? true)
                        }

                        const hasEntrants = firstFeederHasEntrants || secondFeederHasEntrants
                        const hasBye = hasEntrants &&
                            firstFeederHasEntrants !== secondFeederHasEntrants &&
                            feedersResolved
                        const winnerRosterId = hasBye
                            ? (firstFeederHasEntrants ? roster1Id : roster2Id)
                            : null
                        const resolved = !hasEntrants || hasBye

                        await tx.tournaments_matches.create({
                            data: {
                                stage_id: stageId,
                                roster1_id: roster1Id,
                                roster2_id: roster2Id,
                                winner_roster_id: winnerRosterId,
                                status_code: hasBye ? "COMPLETED" : "SCHEDULED",
                                ended_at: winnerRosterId ? baseCreatedAt : null,
                                round_number: round,
                                created_at: new Date(baseCreatedAt.getTime() + (round - 1) * 1000 + matchIndex),
                            },
                        })

                        currentRound.push({
                            winnerRosterId,
                            hasEntrants,
                            resolved,
                        })
                    }

                    previousRound = currentRound
                }
            }

            await tx.tournaments_stages.update({
                where: { id: stageId },
                data: { status_code: "RUNNING" },
            })
        })

        revalidatePath(`/dashboard/tournaments/${tournamentId}`)
        return { success: true, message: "Matchs générés et régénérés avec succès !" }
    } catch (error) {
        console.error("Erreur generateStageMatches:", error)
        return { success: false, message: "Erreur lors de la génération des matchs." }
    }
}