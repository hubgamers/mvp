import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { prisma } from "@/lib/prisma"
import { OverlayView, type OverlayMatch, type OverlayStage } from "./overlay-view"

export const metadata: Metadata = {
  title: "HubGamers Broadcast Overlay",
  robots: { index: false, follow: false },
}

interface OverlayPageProps {
  params: Promise<{ token: string }>
}

export default function OverlayPage(props: OverlayPageProps) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-transparent" />}>
      <OverlayPageContent {...props} />
    </Suspense>
  )
}

async function OverlayPageContent({ params }: OverlayPageProps) {
  await connection()
  const { token } = await params
  const overlay = await prisma.studio_overlays.findUnique({
    where: { access_token: token },
    include: {
      studios: {
        include: {
          studio_scenes_config: true,
        },
      },
    },
  })

  if (!overlay || !overlay.is_enabled) notFound()

  const studio = overlay.studios
  let tournamentId = studio.tournament_id
  if (!tournamentId && studio.active_match_id) {
    const activeMatch = await prisma.tournaments_matches.findUnique({
      where: { id: studio.active_match_id },
      select: { tournaments_stages: { select: { tournament_id: true } } },
    })
    tournamentId = activeMatch?.tournaments_stages.tournament_id ?? null
  }

  const tournament = tournamentId
    ? await prisma.tournaments.findUnique({
        where: { id: tournamentId, deleted: false },
        select: {
          name: true,
          tournaments_stages: {
            orderBy: { created_at: "asc" },
            include: {
              tournament_stage_types: { select: { label: true } },
              tournaments_matches: {
                orderBy: [{ round_number: "asc" }, { scheduled_at: "asc" }],
                include: {
                  match_statuses: { select: { label: true } },
                  rosters_tournaments_matches_roster1_idTorosters: {
                    select: { id: true, name: true },
                  },
                  rosters_tournaments_matches_roster2_idTorosters: {
                    select: { id: true, name: true },
                  },
                  tournaments_match_games: {
                    select: {
                      game_number: true,
                      map_name: true,
                      winner_roster_id: true,
                    },
                  },
                },
              },
            },
          },
        },
      })
    : null

  const stages: OverlayStage[] = (tournament?.tournaments_stages ?? []).map((stage) => ({
    id: stage.id,
    name: stage.name || stage.tournament_stage_types.label,
    typeCode: stage.type_code,
    matches: stage.tournaments_matches.map((match): OverlayMatch => ({
      id: match.id,
      roster1Id: match.roster1_id,
      roster2Id: match.roster2_id,
      roster1Name: match.rosters_tournaments_matches_roster1_idTorosters?.name ?? "À déterminer",
      roster2Name: match.rosters_tournaments_matches_roster2_idTorosters?.name ?? "À déterminer",
      winnerRosterId: match.winner_roster_id,
      roster1Score: match.tournaments_match_games.filter(
        (game) => game.winner_roster_id === match.roster1_id && Boolean(match.roster1_id)
      ).length,
      roster2Score: match.tournaments_match_games.filter(
        (game) => game.winner_roster_id === match.roster2_id && Boolean(match.roster2_id)
      ).length,
      statusCode: match.status_code,
      statusLabel: match.match_statuses.label,
      groupName: match.group_name,
      roundNumber: match.round_number,
      scheduledAt: match.scheduled_at?.toISOString() ?? null,
      maps: match.tournaments_match_games
        .sort((a, b) => (a.game_number ?? 0) - (b.game_number ?? 0))
        .map((game) => game.map_name)
        .filter((name): name is string => Boolean(name)),
    })),
  }))

  const activeMatch =
    stages.flatMap((stage) => stage.matches).find((match) => match.id === studio.active_match_id) ??
    stages.flatMap((stage) => stage.matches).find((match) => match.statusCode.toUpperCase() === "LIVE") ??
    stages
      .flatMap((stage) => stage.matches)
      .filter((match) => match.scheduledAt)
      .sort((a, b) => Date.parse(a.scheduledAt!) - Date.parse(b.scheduledAt!))[0] ??
    null

  return (
    <OverlayView
      typeCode={overlay.type_code}
      tournamentName={tournament?.name ?? null}
      primaryColor={studio.studio_scenes_config[0]?.primary_color ?? "#00F0FF"}
      secondaryColor={studio.studio_scenes_config[0]?.secondary_color ?? "#A855F7"}
      stages={stages}
      activeMatch={activeMatch}
    />
  )
}
