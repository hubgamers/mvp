"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { AlertCircle, Archive, ArrowLeft, Calendar, Gamepad2, Save, Trophy, Users } from "lucide-react"
import { archiveTournament, saveTournament } from "@/app/actions/tournament.actions"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface TournamentValues {
  id: string
  name: string
  slug: string
  game_id: string
  status_code: string
  format: string
  platform: string
  cashprize: number
  prix_entree: string
  nb_rosters: number
  checkin_enabled: boolean
  checkin_start_at: string | null
  checkin_end_at: string | null
  registration_start_at: string | null
  registration_end_at: string | null
  start_at: string | null
  end_at: string | null
}

interface TournamentEditFormProps {
  tournament: TournamentValues
  games: { id: string; name: string }[]
  statuses: { code: string; label: string }[]
}

type DateField =
  | "registration_start_at"
  | "registration_end_at"
  | "checkin_start_at"
  | "checkin_end_at"
  | "start_at"
  | "end_at"

function toLocalDateTime(value: string | null) {
  if (!value) return ""
  const date = new Date(value)
  const pad = (part: number) => String(part).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromLocalDateTime(value: string) {
  return value ? new Date(value) : null
}

export default function TournamentEditForm({ tournament, games, statuses }: TournamentEditFormProps) {
  const router = useRouter()
  const [values, setValues] = useState(tournament)
  const [dates, setDates] = useState<Record<DateField, string>>({
    registration_start_at: toLocalDateTime(tournament.registration_start_at),
    registration_end_at: toLocalDateTime(tournament.registration_end_at),
    checkin_start_at: toLocalDateTime(tournament.checkin_start_at),
    checkin_end_at: toLocalDateTime(tournament.checkin_end_at),
    start_at: toLocalDateTime(tournament.start_at),
    end_at: toLocalDateTime(tournament.end_at),
  })
  const [loading, setLoading] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateValue = <K extends keyof TournamentValues>(key: K, value: TournamentValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const result = await saveTournament({
        tournament_id: values.id,
        name: values.name,
        slug: values.slug,
        game_id: values.game_id,
        status_code: values.status_code,
        format: values.format,
        platform: values.platform,
        cashprize: Number(values.cashprize) || 0,
        prix_entree: values.prix_entree,
        nb_rosters: Number(values.nb_rosters),
        checkin_enabled: values.checkin_enabled,
        registration_start_at: fromLocalDateTime(dates.registration_start_at),
        registration_end_at: fromLocalDateTime(dates.registration_end_at),
        checkin_start_at: fromLocalDateTime(dates.checkin_start_at),
        checkin_end_at: fromLocalDateTime(dates.checkin_end_at),
        start_at: fromLocalDateTime(dates.start_at),
        end_at: fromLocalDateTime(dates.end_at),
      })

      if (!result.success) {
        setError(result.message)
        return
      }

      if (!result.tournament) {
        setError("Le tournoi a été sauvegardé, mais son identifiant est introuvable.")
        return
      }

      router.push(`/dashboard/tournaments/${result.tournament.id}`)
      router.refresh()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Erreur lors de l'enregistrement.")
    } finally {
      setLoading(false)
    }
  }

  const handleArchive = async () => {
    if (!window.confirm("Archiver ce tournoi ? Il ne sera plus visible et ne comptera plus dans votre quota.")) return

    setArchiving(true)
    setError(null)
    try {
      const result = await archiveTournament(tournament.id)
      if (!result.success) {
        setError(result.message)
        return
      }

      router.push("/dashboard/tournaments")
      router.refresh()
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Erreur lors de l’archivage.")
    } finally {
      setArchiving(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-6 lg:p-8">
      <div className="flex items-center gap-4">
        <Button asChild variant="outline" size="icon" className="rounded-full border-white/10">
          <Link href={`/dashboard/tournaments/${tournament.id}`} aria-label="Retour au tournoi">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-amber-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Gestion du tournoi</span>
          </div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-white sm:text-3xl">Modifier le tournoi</h1>
          <p className="mt-1 text-sm text-muted-foreground">{tournament.name}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Card className="border-white/10 bg-card/70 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold text-white">
              <Gamepad2 className="size-4 text-cyan-400" />
              Identité du tournoi
            </CardTitle>
            <CardDescription className="text-xs">Modifiez le nom, l’adresse publique et les informations du jeu.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Titre du tournoi *</Label>
                <Input id="name" required value={values.name} onChange={(event) => updateValue("name", event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="slug">Slug URL *</Label>
                <div className="flex items-center">
                  <span className="rounded-l-md border border-r-0 border-white/10 bg-white/5 px-3 py-2 text-xs text-muted-foreground">/tournaments/</span>
                  <Input
                    id="slug"
                    required
                    value={values.slug}
                    onChange={(event) => updateValue("slug", event.target.value)}
                    className="rounded-l-none"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="game">Jeu *</Label>
                <select
                  id="game"
                  required
                  value={values.game_id}
                  onChange={(event) => updateValue("game_id", event.target.value)}
                  className="h-10 w-full rounded-md border border-white/10 bg-black/40 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                  <option value="" disabled>Sélectionner un jeu</option>
                  {games.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Statut</Label>
                <select
                  id="status"
                  value={values.status_code}
                  onChange={(event) => updateValue("status_code", event.target.value)}
                  className="h-10 w-full rounded-md border border-white/10 bg-black/40 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                  {statuses.map((status) => <option key={status.code} value={status.code}>{status.label}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="platform">Plateforme</Label>
                <select
                  id="platform"
                  value={values.platform}
                  onChange={(event) => updateValue("platform", event.target.value)}
                  className="h-10 w-full rounded-md border border-white/10 bg-black/40 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                  <option value="">Non définie</option>
                  <option value="PC">PC (Windows)</option>
                  <option value="Crossplay">Crossplay (PC & consoles)</option>
                  <option value="PlayStation 5">PlayStation 5</option>
                  <option value="Xbox Series">Xbox Series X/S</option>
                  <option value="Nintendo Switch">Nintendo Switch</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="format">Format du tournoi</Label>
                <select
                  id="format"
                  value={values.format}
                  onChange={(event) => updateValue("format", event.target.value)}
                  className="h-10 w-full rounded-md border border-white/10 bg-black/40 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                  <option value="">Non défini</option>
                  <option value="5v5 Élimination Directe">5v5 Élimination Directe</option>
                  <option value="5v5 Double Élimination">5v5 Double Élimination</option>
                  <option value="3v3 Arbre à élimination">3v3 Arbre à élimination</option>
                  <option value="2v2 Duo Cup">2v2 Duo Cup</option>
                  <option value="1v1 Showdown">1v1 Showdown</option>
                  <option value="Phase de poules + Arbre final">Phase de poules + Arbre final</option>
                  {![
                    "5v5 Élimination Directe",
                    "5v5 Double Élimination",
                    "3v3 Arbre à élimination",
                    "2v2 Duo Cup",
                    "1v1 Showdown",
                    "Phase de poules + Arbre final",
                  ].includes(values.format) && values.format && <option value={values.format}>{values.format}</option>}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/10 bg-card/70 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold text-white">
              <Users className="size-4 text-purple-400" />
              Capacité et récompenses
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="nb_rosters">Équipes maximum</Label>
                <select
                  id="nb_rosters"
                  value={values.nb_rosters}
                  onChange={(event) => updateValue("nb_rosters", Number(event.target.value))}
                  className="h-10 w-full rounded-md border border-white/10 bg-black/40 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
                >
                  {[4, 8, 16, 32, 64].map((number) => <option key={number} value={number}>{number} équipes</option>)}
                  {![4, 8, 16, 32, 64].includes(values.nb_rosters) && <option value={values.nb_rosters}>{values.nb_rosters} équipes</option>}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cashprize">Cashprize total (€)</Label>
                <Input id="cashprize" type="number" min="0" step="0.01" value={values.cashprize} onChange={(event) => updateValue("cashprize", Number(event.target.value))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prix_entree">Frais d’inscription</Label>
                <Input id="prix_entree" value={values.prix_entree} onChange={(event) => updateValue("prix_entree", event.target.value)} placeholder="Gratuit ou 10 € par joueur" />
              </div>
            </div>
            <label htmlFor="checkin_enabled" className="flex cursor-pointer items-center gap-3 pt-1 text-sm text-slate-300">
              <input
                id="checkin_enabled"
                type="checkbox"
                checked={values.checkin_enabled}
                onChange={(event) => updateValue("checkin_enabled", event.target.checked)}
                className="size-4 rounded border-white/20 bg-black/40 text-cyan-400 focus:ring-cyan-400"
              />
              Activer le check-in
            </label>
          </CardContent>
        </Card>

        <Card className="border-white/10 bg-card/70 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold text-white">
              <Calendar className="size-4 text-emerald-400" />
              Calendrier
            </CardTitle>
            <CardDescription className="text-xs">Les champs vides seront effacés lors de l’enregistrement.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {([
              ["registration_start_at", "Ouverture des inscriptions"],
              ["registration_end_at", "Clôture des inscriptions"],
              ["checkin_start_at", "Début du check-in"],
              ["checkin_end_at", "Fin du check-in"],
              ["start_at", "Début du tournoi"],
              ["end_at", "Fin du tournoi"],
            ] as const).map(([field, label]) => (
              <div key={field} className="space-y-2">
                <Label htmlFor={field}>{label}</Label>
                <Input
                  id={field}
                  type="datetime-local"
                  value={dates[field]}
                  onChange={(event) => setDates((current) => ({ ...current, [field]: event.target.value }))}
                  className="bg-black/40"
                />
              </div>
            ))}
          </CardContent>
          <CardFooter className="flex items-center justify-between border-t border-white/10 p-6">
            <Button asChild variant="ghost" className="text-muted-foreground">
              <Link href={`/dashboard/tournaments/${tournament.id}`}>Annuler</Link>
            </Button>
            <Button type="submit" disabled={loading} className="bg-gradient-to-r from-amber-500 to-yellow-600 font-black text-slate-950 hover:from-amber-400 hover:to-yellow-500">
              <Save className="size-4" />
              {loading ? "Enregistrement..." : "Enregistrer les modifications"}
            </Button>
          </CardFooter>
        </Card>
      </form>

      <Card className="border-red-500/20 bg-red-500/[0.04]">
        <CardHeader>
          <CardTitle className="text-base font-bold text-red-300">Archiver ce tournoi</CardTitle>
          <CardDescription>
            Le tournoi ne sera plus visible ni modifiable et libérera une place dans votre quota de tournois actifs.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex justify-end border-t border-red-500/10 p-6">
          <Button type="button" variant="destructive" onClick={handleArchive} disabled={archiving || loading}>
            <Archive className="size-4" />
            {archiving ? "Archivage..." : "Archiver le tournoi"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
