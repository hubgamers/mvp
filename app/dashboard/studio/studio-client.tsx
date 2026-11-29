"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Copy, Check, Tv, Palette, Sparkles, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  updateStudioOverlayType,
  updateStudioStyle,
  updateStudioTournament,
} from "@/app/actions/studio.actions"
import { studio_overlays, studio_scenes_config, studios } from "@prisma/client"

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

interface StudioClientProps {
  studio: studios & {
    studio_overlays: (studio_overlays & {
      overlay_types: { label: string } | null
    })[]
    studio_scenes_config: studio_scenes_config[]
  }
  availableTournaments: { id: string; name: string }[]
  overlayLimit: number
  customizationAllowed: boolean
}

export function StudioClient({
  studio,
  availableTournaments,
  overlayLimit,
  customizationAllowed,
}: StudioClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [copiedToken, setCopiedToken] = useState<string | null>(null)
  const config = studio.studio_scenes_config?.[0] || {
    primary_color: "#00F0FF",
    secondary_color: "#A855F7",
    font_family: "Inter",
  }

  const [primaryColor, setPrimaryColor] = useState(
    customizationAllowed ? config.primary_color || "#00F0FF" : "#00F0FF"
  )
  const [secondaryColor, setSecondaryColor] = useState(
    customizationAllowed ? config.secondary_color || "#A855F7" : "#A855F7"
  )

  const origin = typeof window !== "undefined" ? window.location.origin : "https://hubgamers.pro"

  const copyOverlayUrl = async (token: string) => {
    const url = `${origin}/overlays/${token}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedToken(token)
      setTimeout(() => setCopiedToken(null), 2000)
    } catch {
      toast.error("Impossible de copier l'URL de l'overlay.")
    }
  }

  const handleTournamentChange = (tournamentId: string) => {
    startTransition(async () => {
      const result = await updateStudioTournament(tournamentId || null)
      if (!result.success) {
        toast.error(result.message)
        return
      }
      toast.success(result.message)
      router.refresh()
    })
  }

  const handleOverlayTypeChange = (overlayId: string, typeCode: string) => {
    startTransition(async () => {
      const result = await updateStudioOverlayType(overlayId, typeCode)
      if (!result.success) {
        toast.error(result.message)
        return
      }
      toast.success("Type d'overlay enregistré.")
      router.refresh()
    })
  }

  const handleStyleSave = () => {
    startTransition(async () => {
      const result = await updateStudioStyle(primaryColor, secondaryColor)
      if (!result.success) {
        toast.error(result.message)
        return
      }
      toast.success(result.message)
      router.refresh()
    })
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Colonne gauche (2/3) : Liste des Overlays */}
      <div className="lg:col-span-2 space-y-6">
        <Card className="border-white/10 bg-card/60 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold text-white flex items-center gap-2">
              <Tv className="size-4 text-cyan-400" />
              Sources OBS · {studio.studio_overlays.length}/{overlayLimit}
            </CardTitle>
            <CardDescription className="text-xs">
              Chaque URL est une vraie source navigateur transparente, actualisée automatiquement.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 rounded-xl border border-cyan-500/15 bg-cyan-950/15 p-4">
              <Label htmlFor="studio-tournament" className="text-xs font-semibold">
                Tournoi lié aux overlays
              </Label>
              <select
                id="studio-tournament"
                value={studio.tournament_id || ""}
                onChange={(event) => handleTournamentChange(event.target.value)}
                disabled={isPending}
                className="h-10 w-full rounded-md border border-white/10 bg-black/50 px-3 text-sm text-white"
              >
                <option value="">Aucun tournoi sélectionné</option>
                {availableTournaments.map((tournament) => (
                  <option key={tournament.id} value={tournament.id}>
                    {tournament.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground">
                Les poules, matchs et brackets des sources utiliseront ce tournoi.
              </p>
            </div>
            {studio.studio_overlays?.map((overlay: studio_overlays) => {
              const fullUrl = `${origin}/overlays/${overlay.access_token}`
              return (
                <div
                  key={overlay.id}
                  className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <Label htmlFor={`overlay-type-${overlay.id}`} className="text-xs font-semibold">
                        Contenu de la source
                      </Label>
                      <select
                        id={`overlay-type-${overlay.id}`}
                        value={overlay.type_code}
                        onChange={(event) => handleOverlayTypeChange(overlay.id, event.target.value)}
                        disabled={isPending}
                        className="h-9 w-full rounded-md border border-white/10 bg-black/50 px-3 text-xs text-white"
                      >
                        {overlayTypeOptions.map((option) => (
                          <option key={option.code} value={option.code}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Badge
                      variant="outline"
                      className={`w-fit text-[10px] ${overlay.is_enabled
                        ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                        : "border-white/10 text-muted-foreground"
                        }`}
                    >
                      {overlay.is_enabled ? "Actif · actualisé en direct" : "Désactivé"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={fullUrl}
                      className="bg-black/60 border-white/10 font-mono text-xs text-slate-300 h-9"
                    />
                    <Button
                      size="sm"
                      onClick={() => copyOverlayUrl(overlay.access_token)}
                      className="h-9 px-3 shrink-0 bg-white/10 hover:bg-white/20 text-white text-xs"
                    >
                      {copiedToken === overlay.access_token ? (
                        <>
                          <Check className="size-3.5 mr-1 text-emerald-400" />
                          Copié !
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5 mr-1" />
                          Copier l&apos;URL
                        </>
                      )}
                    </Button>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-9 shrink-0 border-white/10 bg-white/5 text-white"
                    >
                      <a href={fullUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="size-3.5" />
                        Aperçu
                      </a>
                    </Button>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>

      {/* Colonne droite (1/3) : Paramètres du flux & Couleurs */}
      <div className="space-y-6">
        <Card className="border-white/10 bg-card/60 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold text-white flex items-center gap-2">
              <Palette className="size-4 text-purple-400" />
              Charte Graphique du Stream
            </CardTitle>
            <CardDescription className="text-xs">
              {customizationAllowed
                ? "Personnalisez les couleurs appliquées aux bandeaux de score et à l'arbre."
                : "Les couleurs prédéfinies sont incluses. La personnalisation est réservée à Studio Plus et Pro."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Couleur Primaire (Scoreboard)</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  disabled={!customizationAllowed}
                  className="size-9 rounded cursor-pointer bg-transparent border-0"
                />
                <Input
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  readOnly={!customizationAllowed}
                  className="bg-black/40 border-white/10 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold">Couleur Secondaire (Accents)</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  disabled={!customizationAllowed}
                  className="size-9 rounded cursor-pointer bg-transparent border-0"
                />
                <Input
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  readOnly={!customizationAllowed}
                  className="bg-black/40 border-white/10 font-mono text-xs"
                />
              </div>
            </div>

            <div className="pt-2">
              {customizationAllowed ? (
                <Button
                  onClick={handleStyleSave}
                  disabled={isPending}
                  className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs"
                >
                  Enregistrer le style OBS
                </Button>
              ) : (
                <Button asChild className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs">
                  <Link href="/dashboard/billing?category=studio">Passer à Studio Plus</Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/10 bg-gradient-to-br from-cyan-950/20 to-black/40 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="size-4 text-cyan-400" />
              Guide d&apos;intégration
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-300 space-y-2">
            <p>1. Lancez <strong>OBS Studio</strong> ou <strong>Streamlabs</strong>.</p>
            <p>2. Cliquez sur <strong>+</strong> dans vos sources et choisissez <strong>Navigateur</strong>.</p>
            <p>3. Collez l&apos;URL de l&apos;overlay souhaité.</p>
            <p>4. Définissez la taille à <strong>1920</strong> en largeur et <strong>1080</strong> en hauteur.</p>
            <p>5. L&apos;overlay se rafraîchit automatiquement toutes les 15 secondes.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
