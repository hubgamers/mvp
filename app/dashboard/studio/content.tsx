import { redirect } from "next/navigation"
import { createClient } from "@/utils/supabase/server"
import { Clapperboard } from "lucide-react"
import { StudioClient } from "./studio-client"
import { getTournamentsByUser } from "@/app/actions/tournament.actions"
import { getOrCreateStudio } from "@/app/actions/studio.actions"

export const metadata = {
  title: "Studio Broadcast OBS · HubGamers",
  description: "Console de diffusion esport et overlays dynamiques pour OBS Studio et vMix.",
}

interface StudioPageProps {
  searchParams: Promise<{
    tournament_id?: string
  }>
}

export default async function StudioPage({ searchParams }: StudioPageProps) {
  const { tournament_id } = await searchParams
  const normalizedTournamentId = tournament_id?.trim() || undefined

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  // Exécution en parallèle pour optimiser le temps de chargement
  const [studioData, rawTournamentsResponse] = await Promise.all([
    getOrCreateStudio(normalizedTournamentId),
    getTournamentsByUser(),
  ])

  const { userStudio, studioEntitlements, overlayLimit, canShowSponsorsAndCasters } = studioData

  if (!userStudio) {
    throw new Error("Impossible de charger ou d'initialiser le studio.")
  }

  const tournamentsArray = rawTournamentsResponse.success
    ? rawTournamentsResponse.tournaments ?? []
    : []

  const normalizedScenesConfig = userStudio.studio_scenes_config.map((config) => ({
    ...config,
    show_sponsors: canShowSponsorsAndCasters && Boolean(config.show_sponsors),
    show_casters: canShowSponsorsAndCasters && Boolean(config.show_casters),
  }))

  const serializedStudio = {
    ...userStudio,
    tournaments: userStudio.tournaments
      ? {
          ...userStudio.tournaments,
          cashprize: userStudio.tournaments.cashprize !== null
            ? Number(userStudio.tournaments.cashprize)
            : null,
          prix_entree: userStudio.tournaments.prix_entree !== null
            ? Number(userStudio.tournaments.prix_entree)
            : null,
        }
      : null,
  }

  const studioForClient = {
    ...serializedStudio,
    studio_overlays: (serializedStudio.studio_overlays ?? []).slice(0, overlayLimit),
    studio_scenes_config: normalizedScenesConfig,
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-6 lg:p-8 max-w-7xl mx-auto w-full">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Clapperboard className="size-4 text-purple-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
            OBS & STREAM ENGINE
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight">
          Studio Broadcast & Overlays Live
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Générez des sources de navigateur (Browser Source) temps réel pour afficher l&apos;arbre, les scores et les matchs sur votre live Twitch / YouTube.
        </p>
      </div>

      <StudioClient
        studio={studioForClient}
        availableTournaments={tournamentsArray.map(({ id, name }) => ({ id, name }))}
        overlayLimit={overlayLimit}
        customizationAllowed={studioEntitlements.customization}
      />
    </div>
  )
}