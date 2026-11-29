import { getTournamentDetail } from "@/app/actions/tournament.actions"
import { getGames } from "@/app/actions/game.actions"
import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { createClient } from "@/lib/supabase/server"
import TournamentEditForm from "./TournamentEditForm"

interface TournamentEditPageProps {
    params: Promise<{
        slug: string
    }>
}

export const metadata = {
    title: "Modifier le tournoi · HubGamers",
    description: "Modifier les informations et le calendrier de votre tournoi.",
}

export default async function TournamentEditPage({ params }: TournamentEditPageProps) {
    const { slug } = await params
    const tournament = await getTournamentDetail("", slug)
    if (!tournament) notFound()

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const membership = user
        ? tournament.tournaments_members.find((member) => member.user_id === user.id)
        : undefined

    if (!membership || !["ADMIN", "OWNER"].includes(membership.role_code.toUpperCase())) {
        notFound()
    }

    const [gamesResult, statuses] = await Promise.all([
        getGames(),
        prisma.tournament_statuses.findMany({ orderBy: { label: "asc" } }),
    ])

    return (
        <TournamentEditForm
            tournament={{
                id: tournament.id,
                name: tournament.name,
                slug: tournament.slug,
                game_id: tournament.game_id ?? "",
                status_code: tournament.status_code,
                format: tournament.format ?? "",
                platform: tournament.platform ?? "",
                cashprize: tournament.cashprize ? Number(tournament.cashprize) : 0,
                prix_entree: tournament.prix_entree ?? "",
                nb_rosters: tournament.nb_rosters ?? 16,
                checkin_enabled: tournament.checkin_enabled ?? false,
                checkin_start_at: tournament.checkin_start_at?.toISOString() ?? null,
                checkin_end_at: tournament.checkin_end_at?.toISOString() ?? null,
                registration_start_at: tournament.registration_start_at?.toISOString() ?? null,
                registration_end_at: tournament.registration_end_at?.toISOString() ?? null,
                start_at: tournament.start_at?.toISOString() ?? null,
                end_at: tournament.end_at?.toISOString() ?? null,
            }}
            games={gamesResult.success ? gamesResult.games ?? [] : []}
            statuses={statuses}
        />
    )
}