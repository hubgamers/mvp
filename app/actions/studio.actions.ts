"use server"

import { createClient } from "@/utils/supabase/server"
import { prisma } from "@/lib/prisma"
import { getPlanEntitlements, getTournamentEntitlements } from "@/lib/plans"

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

    const effectiveTournamentId = tournamentId ?? userStudio?.tournament_id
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
                    tournament_id: tournamentId || null,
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