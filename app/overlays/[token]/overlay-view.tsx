"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export interface OverlayMatch {
  id: string
  roster1Id: string | null
  roster2Id: string | null
  roster1Name: string
  roster2Name: string
  winnerRosterId: string | null
  roster1Score: number
  roster2Score: number
  statusCode: string
  statusLabel: string
  groupName: string | null
  roundNumber: number | null
  scheduledAt: string | null
  maps: string[]
}

export interface OverlayStage {
  id: string
  name: string
  typeCode: string
  matches: OverlayMatch[]
}

interface OverlayViewProps {
  typeCode: string
  tournamentName: string | null
  primaryColor: string
  secondaryColor: string
  stages: OverlayStage[]
  activeMatch: OverlayMatch | null
}

function isGroupStage(typeCode: string) {
  return /ROUND_ROBIN|GROUP|POOL/i.test(typeCode)
}

function isBracketStage(typeCode: string) {
  return /ELIMINATION|BRACKET/i.test(typeCode)
}

function teamStyle(match: OverlayMatch, rosterId: string | null) {
  return match.winnerRosterId && match.winnerRosterId === rosterId
    ? "font-bold text-emerald-300"
    : "text-white"
}

function MatchRow({ match, primaryColor }: { match: OverlayMatch; primaryColor: string }) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-white/10 bg-slate-950/85 px-5 py-3">
      <div className="min-w-0 flex-1 text-right">
        <span className={`truncate text-lg ${teamStyle(match, match.roster1Id)}`}>
          {match.roster1Name}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-3 font-mono">
        <span className="text-2xl font-black text-white">{match.roster1Score}</span>
        <span className="text-xs text-slate-500">VS</span>
        <span className="text-2xl font-black text-white">{match.roster2Score}</span>
      </div>
      <div className="min-w-0 flex-1">
        <span className={`truncate text-lg ${teamStyle(match, match.roster2Id)}`}>
          {match.roster2Name}
        </span>
      </div>
      <span
        className="shrink-0 rounded px-2 py-1 text-xs font-bold uppercase"
        style={{ color: primaryColor, backgroundColor: `${primaryColor}20` }}
      >
        {match.statusLabel}
      </span>
    </div>
  )
}

function GroupOverlay({
  stages,
  primaryColor,
}: {
  stages: OverlayStage[]
  primaryColor: string
}) {
  const groups = new Map<string, OverlayMatch[]>()
  stages.filter((stage) => isGroupStage(stage.typeCode)).forEach((stage) => {
    stage.matches.forEach((match) => {
      const name = match.groupName || stage.name || "Poule"
      groups.set(name, [...(groups.get(name) ?? []), match])
    })
  })
  const entries = [...groups.entries()]

  if (!entries.length) {
    return <EmptyState message="Aucune phase de poules n'est disponible pour ce tournoi." />
  }

  return (
    <div className="grid grid-cols-2 gap-6">
      {entries.map(([name, matches]) => {
        const teams = new Map<string, {
          name: string
          played: number
          wins: number
          losses: number
          mapsFor: number
          mapsAgainst: number
        }>()
        const getTeam = (id: string | null, teamName: string) => {
          if (!id) return null
          if (!teams.has(id)) {
            teams.set(id, { name: teamName, played: 0, wins: 0, losses: 0, mapsFor: 0, mapsAgainst: 0 })
          }
          return teams.get(id)!
        }

        matches.forEach((match) => {
          const first = getTeam(match.roster1Id, match.roster1Name)
          const second = getTeam(match.roster2Id, match.roster2Name)
          if (!first || !second) return
          first.mapsFor += match.roster1Score
          first.mapsAgainst += match.roster2Score
          second.mapsFor += match.roster2Score
          second.mapsAgainst += match.roster1Score
          if (match.winnerRosterId) {
            first.played += 1
            second.played += 1
            if (match.winnerRosterId === match.roster1Id) {
              first.wins += 1
              second.losses += 1
            } else {
              second.wins += 1
              first.losses += 1
            }
          }
        })

        const standings = [...teams.values()].sort(
          (a, b) =>
            b.wins - a.wins ||
            (b.mapsFor - b.mapsAgainst) - (a.mapsFor - a.mapsAgainst) ||
            a.name.localeCompare(b.name)
        )

        return (
          <section key={name} className="overflow-hidden rounded-xl border border-white/10 bg-slate-950/90">
            <h2
              className="border-b border-white/10 px-5 py-3 text-xl font-black uppercase tracking-wide"
              style={{ color: primaryColor }}
            >
              {name}
            </h2>
            <div className="grid grid-cols-[1fr_48px_48px_48px] gap-3 border-b border-white/5 px-5 py-2 text-xs font-bold uppercase text-slate-400">
              <span>Équipe</span><span className="text-center">J</span>
              <span className="text-center">V</span><span className="text-center">D</span>
            </div>
            {standings.length ? standings.map((team, index) => (
              <div
                key={team.name}
                className="grid grid-cols-[1fr_48px_48px_48px] gap-3 border-b border-white/5 px-5 py-2.5 text-sm last:border-0"
              >
                <span className="truncate text-white">
                  <span className="mr-3 font-mono text-slate-500">{index + 1}</span>{team.name}
                </span>
                <span className="text-center text-slate-300">{team.played}</span>
                <span className="text-center font-bold text-emerald-300">{team.wins}</span>
                <span className="text-center text-slate-400">{team.losses}</span>
              </div>
            )) : <p className="px-5 py-4 text-sm text-slate-400">Matchs à venir</p>}
            <div className="space-y-2 border-t border-white/10 p-4">
              {matches.slice(0, 4).map((match) => (
                <MatchRow key={match.id} match={match} primaryColor={primaryColor} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function BracketOverlay({
  stages,
  primaryColor,
}: {
  stages: OverlayStage[]
  primaryColor: string
}) {
  const bracketStages = stages.filter((stage) => isBracketStage(stage.typeCode))
  if (!bracketStages.length) {
    return <EmptyState message="Aucun bracket n'est disponible pour ce tournoi." />
  }
  return (
    <div className="flex items-start gap-8 overflow-x-auto pb-4">
      {bracketStages.flatMap((stage) => {
        const rounds = new Map<number, OverlayMatch[]>()
        stage.matches.forEach((match) => {
          const round = match.roundNumber ?? 1
          rounds.set(round, [...(rounds.get(round) ?? []), match])
        })
        return [...rounds.entries()]
          .sort(([a], [b]) => a - b)
          .map(([round, matches], index, allRounds) => (
            <section key={`${stage.id}-${round}`} className="w-72 shrink-0 space-y-3">
              <h2
                className="rounded-lg border border-white/10 bg-slate-950/90 px-4 py-3 text-center text-sm font-black uppercase"
                style={{ color: primaryColor }}
              >
                {allRounds.length === 1 ? stage.name : index === allRounds.length - 1 ? "Finale" : `Tour ${round}`}
              </h2>
              {matches.map((match) => (
                <div key={match.id} className="space-y-2 rounded-xl border border-white/10 bg-slate-950/90 p-4">
                  {[1, 2].map((side) => {
                    const rosterId = side === 1 ? match.roster1Id : match.roster2Id
                    const name = side === 1 ? match.roster1Name : match.roster2Name
                    const score = side === 1 ? match.roster1Score : match.roster2Score
                    return (
                      <div
                        key={side}
                        className={`flex items-center justify-between gap-3 rounded-md bg-white/5 px-3 py-2 text-sm ${teamStyle(match, rosterId)}`}
                      >
                        <span className="truncate">{name}</span>
                        <span className="font-mono font-black">{score}</span>
                      </div>
                    )
                  })}
                  <p className="text-right text-[10px] uppercase tracking-wide text-slate-400">{match.statusLabel}</p>
                </div>
              ))}
            </section>
          ))
      })}
    </div>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/15 bg-slate-950/70 px-8 py-12 text-center text-lg text-slate-300">
      {message}
    </div>
  )
}

export function OverlayView({
  typeCode,
  tournamentName,
  primaryColor,
  secondaryColor,
  stages,
  activeMatch,
}: OverlayViewProps) {
  const router = useRouter()
  const normalizedType = typeCode.toUpperCase()
  const allMatches = stages.flatMap((stage) => stage.matches)
  const groupStages = stages.filter((stage) => isGroupStage(stage.typeCode))
  const bracketStages = stages.filter((stage) => isBracketStage(stage.typeCode))

  useEffect(() => {
    const intervalId = window.setInterval(() => router.refresh(), 15_000)
    return () => window.clearInterval(intervalId)
  }, [router])

  let content
  if (normalizedType === "GROUPS") {
    content = <GroupOverlay stages={stages} primaryColor={primaryColor} />
  } else if (normalizedType === "BRACKET") {
    content = <BracketOverlay stages={stages} primaryColor={primaryColor} />
  } else if (normalizedType === "SCHEDULE") {
    const scheduledMatches = [...allMatches]
      .sort((a, b) => {
        if (a.statusCode === "LIVE") return -1
        if (b.statusCode === "LIVE") return 1
        return (a.scheduledAt ? Date.parse(a.scheduledAt) : Infinity) -
          (b.scheduledAt ? Date.parse(b.scheduledAt) : Infinity)
      })
      .slice(0, 8)
    content = scheduledMatches.length
      ? <div className="space-y-3">{scheduledMatches.map((match) => (
          <MatchRow key={match.id} match={match} primaryColor={primaryColor} />
        ))}</div>
      : <EmptyState message="Aucun match programmé pour le moment." />
  } else if (normalizedType === "STARTING_SOON") {
    content = (
      <div className="rounded-2xl border border-white/10 bg-slate-950/90 px-16 py-12 text-center">
        <p className="text-sm font-bold uppercase tracking-[0.35em]" style={{ color: secondaryColor }}>
          HubGamers Broadcast
        </p>
        <p className="mt-4 text-5xl font-black text-white">Le live commence bientôt</p>
        <p className="mt-3 text-xl text-slate-300">{tournamentName ?? "Restez connectés"}</p>
      </div>
    )
  } else if (normalizedType === "VETO" || normalizedType === "VETO_PHASE") {
    content = <EmptyState message="La phase de veto apparaîtra ici lorsqu'elle sera disponible." />
  } else if (activeMatch) {
    content = (
      <div className="flex items-center gap-8 rounded-2xl border border-white/10 bg-slate-950/90 px-10 py-8 shadow-2xl">
        <div className="min-w-0 flex-1 text-right">
          <p className="truncate text-3xl font-black text-white">{activeMatch.roster1Name}</p>
        </div>
        <div className="flex shrink-0 items-center gap-6 rounded-xl px-8 py-5" style={{ backgroundColor: `${primaryColor}18` }}>
          <span className="text-6xl font-black text-white">{activeMatch.roster1Score}</span>
          <span className="text-sm font-bold text-slate-400">VS</span>
          <span className="text-6xl font-black text-white">{activeMatch.roster2Score}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-3xl font-black text-white">{activeMatch.roster2Name}</p>
        </div>
        <span className="absolute right-8 top-8 rounded px-3 py-1 text-sm font-bold uppercase" style={{ color: primaryColor }}>
          {activeMatch.statusLabel}
        </span>
      </div>
    )
  } else if (normalizedType === "MATCH_INFO") {
    content = <EmptyState message="Aucun match actif ou programmé pour ce tournoi." />
  } else if (groupStages.length || bracketStages.length) {
    content = (
      <div className="space-y-6">
        {groupStages.length > 0 && <GroupOverlay stages={groupStages} primaryColor={primaryColor} />}
        {bracketStages.length > 0 && <BracketOverlay stages={bracketStages} primaryColor={primaryColor} />}
      </div>
    )
  } else {
    content = <EmptyState message="Sélectionnez un tournoi pour afficher ses matchs et résultats." />
  }

  return (
    <main className="obs-overlay min-h-screen w-full bg-transparent p-10 text-white">
      <div className="relative mx-auto max-w-[1800px] space-y-5">
        {(tournamentName || normalizedType !== "STARTING_SOON") && (
          <header className="flex items-end justify-between border-l-4 pl-4" style={{ borderColor: primaryColor }}>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.3em]" style={{ color: secondaryColor }}>
                HUBGAMERS · LIVE
              </p>
              <h1 className="mt-1 text-2xl font-black uppercase tracking-wide text-white">
                {tournamentName || "Match en direct"}
              </h1>
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              {normalizedType === "GROUPS" ? "Phase de poules" : normalizedType === "BRACKET" ? "Arbre du tournoi" : ""}
            </p>
          </header>
        )}
        {content}
      </div>
    </main>
  )
}
