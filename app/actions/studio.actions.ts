"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/utils/supabase/server"
import { prisma } from "@/lib/prisma"
import { getPlanEntitlements, getTournamentEntitlements } from "@/lib/plans"

const overlayTypeOptions = [
    { code: "SCOREBOARD", label: "Tableau des scores" },
    { code: "MATCH_INFO", label: "Match en direct" },
    { code: "GROUPS", label: "Poules & classement" },
    { code: "SCHEDULE", label: "Matchs à venir" },
    { code: "BRACKET", label: "Bracket du tournoi" },
    { code: "STARTING_SOON", label: "Écran d'attente" },
    { code: "VETO_PHASE", label: "Phase de veto" },
    { code: "VETO", label: "Phase de veto" },
]

export async function getOrCreateStudio(tournamentId?: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        throw new Error("Non authentifié.")
    }

    // 1. Récupérer le studio existant de l'utilisateur avec toutes ses relations
    let userStudio = await prisma.studios.findFirst({
        where: {
            owner_user_id: user.id,
        },
        include: {
            studio_overlays: {
                include: { overlay_types: true },
            },
            studio_scenes_config: true,
            tournaments: true,
            tournaments_matches: {
                include: {
                    rosters_tournaments_matches_roster1_idTorosters: true,
                    rosters_tournaments_matches_roster2_idTorosters: true,
                },
            },
        },
    })

    const requestedTournamentId = tournamentId?.trim() || undefined
    if (requestedTournamentId) {
        const membership = await prisma.tournaments_members.findUnique({
            where: {
                user_id_tournament_id: {
                    user_id: user.id,
                    tournament_id: requestedTournamentId,
                },
            },
            select: { tournament_id: true },
        })
        if (!membership) {
            throw new Error("Vous n'êtes pas membre de ce tournoi.")
        }
    }

    if (userStudio && requestedTournamentId && userStudio.tournament_id !== requestedTournamentId) {
        userStudio = await prisma.studios.update({
            where: { id: userStudio.id },
            data: { tournament_id: requestedTournamentId },
            include: {
                studio_overlays: {
                    include: { overlay_types: true },
                },
                studio_scenes_config: true,
                tournaments: true,
                tournaments_matches: {
                    include: {
                        rosters_tournaments_matches_roster1_idTorosters: true,
                        rosters_tournaments_matches_roster2_idTorosters: true,
                    },
                },
            },
        })
    }

    const effectiveTournamentId = requestedTournamentId ?? userStudio?.tournament_id
    const [studioEntitlements, tournamentEntitlements] = await Promise.all([
        getPlanEntitlements(user.id, "studio"),
        effectiveTournamentId
            ? getTournamentEntitlements(user.id, effectiveTournamentId)
            : Promise.resolve(null),
    ])

    const overlayLimit = tournamentEntitlements
        ? Math.min(
            studioEntitlements.studioOverlays,
            tournamentEntitlements.tournamentOverlays
        )
        : studioEntitlements.studioOverlays

    const canShowSponsorsAndCasters =
        studioEntitlements.sponsorsAndCasters ||
        Boolean(tournamentEntitlements?.sponsorsAndCasters)

    // 2. S'il n'en a pas, on crée uniquement le studio. 
    // Le trigger SQL "tr_on_studio_created" se chargera de créer les overlays et configurations associés en base.
    if (!userStudio) {
        userStudio = await prisma.$transaction(async (tx) => {
            const createdStudio = await tx.studios.create({
                data: {
                    owner_user_id: user.id,
                    name: "Mon Studio HubGamers Broadcast",
                    tournament_id: requestedTournamentId || null,
                },
            })

            return tx.studios.findUniqueOrThrow({
                where: { id: createdStudio.id },
                include: {
                    studio_overlays: {
                        include: { overlay_types: true },
                    },
                    studio_scenes_config: true,
                    tournaments: true,
                    tournaments_matches: {
                        include: {
                            rosters_tournaments_matches_roster1_idTorosters: true,
                            rosters_tournaments_matches_roster2_idTorosters: true,
                        },
                    },
                },
            })
        })
    }

    return {
        userStudio,
        studioEntitlements,
        overlayLimit,
        canShowSponsorsAndCasters,
    }
}

export async function updateStudioTournament(tournamentId: string | null) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, message: "Non authentifié." }

    try {
        const studio = await prisma.studios.findFirst({
            where: { owner_user_id: user.id },
            select: { id: true },
        })
        if (!studio) return { success: false, message: "Studio introuvable." }

        const normalizedTournamentId = tournamentId?.trim() || null
        if (normalizedTournamentId) {
            const membership = await prisma.tournaments_members.findUnique({
                where: {
                    user_id_tournament_id: {
                        user_id: user.id,
                        tournament_id: normalizedTournamentId,
                    },
                },
                select: { tournament_id: true },
            })
            if (!membership) {
                return { success: false, message: "Vous n'êtes pas membre de ce tournoi." }
            }
        }

        await prisma.studios.update({
            where: { id: studio.id },
            data: { tournament_id: normalizedTournamentId },
        })
        revalidatePath("/dashboard/studio")
        return { success: true, message: "Tournoi du studio mis à jour." }
    } catch (error) {
        console.error("Erreur updateStudioTournament:", error)
        return { success: false, message: "Impossible de lier ce tournoi au studio." }
    }
}

export async function updateStudioOverlayType(overlayId: string, typeCode: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, message: "Non authentifié." }

    const overlayType = overlayTypeOptions.find(({ code }) => code === typeCode)
    if (!overlayType) return { success: false, message: "Type d'overlay invalide." }

    try {
        const overlay = await prisma.studio_overlays.findFirst({
            where: { id: overlayId, studios: { owner_user_id: user.id } },
            select: { id: true },
        })
        if (!overlay) return { success: false, message: "Overlay introuvable." }

        await prisma.overlay_types.upsert({
            where: { code: overlayType.code },
            create: { code: overlayType.code, label: overlayType.label },
            update: { label: overlayType.label },
        })
        await prisma.studio_overlays.update({
            where: { id: overlay.id },
            data: { type_code: overlayType.code },
        })
        revalidatePath("/dashboard/studio")
        return { success: true, message: "Overlay mis à jour." }
    } catch (error) {
        console.error("Erreur updateStudioOverlayType:", error)
        return { success: false, message: "Impossible de modifier cet overlay." }
    }
}

export async function updateStudioStyle(primaryColor: string, secondaryColor: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, message: "Non authentifié." }
    if (!/^#[0-9a-fA-F]{6}$/.test(primaryColor) || !/^#[0-9a-fA-F]{6}$/.test(secondaryColor)) {
        return { success: false, message: "Les couleurs doivent être au format hexadécimal." }
    }

    try {
        const [studio, entitlements] = await Promise.all([
            prisma.studios.findFirst({
                where: { owner_user_id: user.id },
                select: { id: true },
            }),
            getPlanEntitlements(user.id, "studio"),
        ])
        if (!studio) return { success: false, message: "Studio introuvable." }
        if (!entitlements.customization) {
            return { success: false, message: "La personnalisation est réservée à Studio Plus et Pro." }
        }

        const config = await prisma.studio_scenes_config.findFirst({
            where: { studio_id: studio.id },
            select: { id: true },
        })
        if (config) {
            await prisma.studio_scenes_config.update({
                where: { id: config.id },
                data: { primary_color: primaryColor, secondary_color: secondaryColor },
            })
        } else {
            await prisma.studio_scenes_config.create({
                data: {
                    studio_id: studio.id,
                    primary_color: primaryColor,
                    secondary_color: secondaryColor,
                },
            })
        }

        revalidatePath("/dashboard/studio")
        return { success: true, message: "Style des overlays enregistré." }
    } catch (error) {
        console.error("Erreur updateStudioStyle:", error)
        return { success: false, message: "Impossible d'enregistrer le style du studio." }
    }
}