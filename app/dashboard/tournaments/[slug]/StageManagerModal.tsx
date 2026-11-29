"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { Users, Shuffle, Play, Layers, Swords } from "lucide-react"
import { generateStageMatches } from "@/app/actions/tournament-stage.actions"
import { rosters, tournaments_stages, tournaments_registrations } from "@prisma/client"
import type { TournamentDetail } from "@/app/actions/tournament.actions"

interface StageManagerModalProps {
    stage: TournamentDetail["tournaments_stages"][number]
    tournament: TournamentDetail
    isOpen: boolean
    onClose: () => void
}

// Fonction utilitaire pure pour générer une répartition équilibrée
function createBalancedPools(rosters: rosters[], count: number): Record<string, rosters[]> {
    const generated: Record<string, rosters[]> = {}
    for (let i = 0; i < count; i++) {
        generated[`Poule ${String.fromCharCode(65 + i)}`] = []
    }
    rosters.forEach((team, idx) => {
        const poolKey = `Poule ${String.fromCharCode(65 + (idx % count))}`
        generated[poolKey].push(team)
    })
    return generated
}

export function StageManagerModal({ stage, tournament, isOpen, onClose }: StageManagerModalProps) {
    const router = useRouter()
    const [loading, setLoading] = useState(false)
    const [nbGroups, setNbGroups] = useState(2)

    const isGroupStage = stage.type_code?.includes("ROUND_ROBIN") || stage.type_code === "POOLS" || stage.type_code?.includes("GROUP")
    const isBracketStage = stage.type_code?.includes("ELIMINATION") || stage.type_code === "BRACKET"

    // Récupérer toutes les équipes confirmées du tournoi (statut CONFIRMED)
    const allAcceptedTeams: rosters[] = tournament.tournaments_registrations?.filter(
        (reg) => reg.status_code === "CONFIRMED"
    ).map((reg) => reg.rosters) || []

    // Équipes sélectionnées pour cette étape
    const [selectedTeams, setSelectedTeams] = useState<rosters[]>(allAcceptedTeams)

    // Initialisation paresseuse des poules au montage du composant (remplace le useEffect)
    const [pools, setPools] = useState<Record<string, rosters[]>>(() => {
        if (!isGroupStage) return {}
        return createBalancedPools(allAcceptedTeams, 2)
    })

    // Mise à jour du nombre de poules directement dans le handler de l'input
    function handleNbGroupsChange(newCount: number) {
        const validCount = Math.max(1, Math.min(8, newCount))
        setNbGroups(validCount)
        if (isGroupStage) {
            setPools(createBalancedPools(selectedTeams, validCount))
        }
    }

    // Activer / Désactiver une équipe
    function toggleTeamSelection(team: rosters) {
        const isSelected = selectedTeams.some((t) => t.id === team.id)

        if (isSelected) {
            setSelectedTeams((prev) => prev.filter((t) => t.id !== team.id))
            setPools((prevPools) => {
                const updatedPools = { ...prevPools }
                Object.keys(updatedPools).forEach((pKey) => {
                    updatedPools[pKey] = updatedPools[pKey].filter((t) => t.id !== team.id)
                })
                return updatedPools
            })
        } else {
            setSelectedTeams((prev) => [...prev, team])
            setPools((prevPools) => {
                const firstPoolKey = Object.keys(prevPools)[0]
                if (!firstPoolKey) return prevPools

                return {
                    ...prevPools,
                    [firstPoolKey]: [...prevPools[firstPoolKey], team]
                }
            })
        }
    }

    // Déplacer manuellement une équipe d'une poule vers une autre via un select
    function handleMoveTeamToPool(team: rosters, targetPool: string) {
        setPools((prevPools) => {
            const updatedPools: Record<string, rosters[]> = {}
            Object.keys(prevPools).forEach((pKey) => {
                updatedPools[pKey] = prevPools[pKey].filter((t) => t.id !== team.id)
            })
            if (updatedPools[targetPool]) {
                updatedPools[targetPool] = [...updatedPools[targetPool], team]
            }
            return updatedPools
        })
    }

    // Mélange aléatoire optionnel pour les poules
    function handleShuffleIntoPools() {
        if (selectedTeams.length === 0) return toast.error("Aucune équipe sélectionnée.")

        const shuffled = [...selectedTeams].sort(() => Math.random() - 0.5)
        setPools(createBalancedPools(shuffled, nbGroups))
        toast.success(`Équipes réparties aléatoirement dans ${nbGroups} poules !`)
    }

    // Changer l'ordre des Seeds (Bracket)
    function handleMoveSeed(index: number, direction: 'up' | 'down') {
        setSelectedTeams((prev) => {
            const newSeeds = [...prev]
            const targetIndex = direction === 'up' ? index - 1 : index + 1

            if (targetIndex < 0 || targetIndex >= newSeeds.length) return prev

            const temp = newSeeds[index]
            newSeeds[index] = newSeeds[targetIndex]
            newSeeds[targetIndex] = temp

            return newSeeds
        })
    }

    // Lancer la génération des matchs
    async function handleGenerate() {
        setLoading(true)
        try {
            const payloadData = isGroupStage ? pools : selectedTeams

            const result = await generateStageMatches({
                stageId: stage.id,
                tournamentId: tournament.id,
                type: isGroupStage ? "ROUND_ROBIN" : "BRACKET",
                data: payloadData,
            })

            if (result.success) {
                toast.success(result.message)
                router.refresh()
                onClose()
            } else {
                toast.error(result.message)
            }
        } catch {
            toast.error("Erreur lors de la génération des matchs.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[800px] bg-slate-900 border-white/10 text-white max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-[10px] text-cyan-400 border-cyan-500/20">
                            {stage.tournament_stage_types?.label || stage.type_code}
                        </Badge>
                        <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/20 text-[10px]">
                            {stage.bo_options?.label || stage.bo_code}
                        </Badge>
                    </div>
                    <DialogTitle className="text-xl font-bold flex items-center gap-2">
                        {isGroupStage ? <Layers className="size-5 text-cyan-400" /> : <Swords className="size-5 text-purple-400" />}
                        Configuration de l&apos;étape : {stage.name}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-400">
                        {isGroupStage
                            ? "Gérez le nombre de poules et répartissez chaque équipe dans sa poule respective (Poule A, Poule B...)."
                            : "Organisez l'ordre des têtes de série (seeds) pour construire l'arbre des matchs jusqu'à la finale."}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    {/* SECTION 1 : LISTE GLOBALE DES ÉQUIPES CONFIRMÉES */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                            <Users className="size-4 text-cyan-400" />
                            Équipes confirmées du tournoi ({allAcceptedTeams.length})
                        </h3>
                        <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-black/30 border border-white/5">
                            {allAcceptedTeams.length === 0 ? (
                                <p className="text-xs text-muted-foreground py-2">Aucune équipe confirmée pour l&apos;instant.</p>
                            ) : (
                                allAcceptedTeams.map((team) => {
                                    const isSelected = selectedTeams.some((t) => t.id === team.id)
                                    return (
                                        <button
                                            key={team.id}
                                            type="button"
                                            onClick={() => toggleTeamSelection(team)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${isSelected
                                                ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-300"
                                                : "bg-white/5 border-white/5 text-slate-400 hover:text-white"
                                                }`}
                                        >
                                            {team.name} {isSelected ? "✓" : "+"}
                                        </button>
                                    )
                                })
                            )}
                        </div>
                    </div>

                    {/* SECTION 2 : CONFIGURATION ET PLACEMENT DES POULES (ROUND ROBIN) */}
                    {isGroupStage && (
                        <div className="space-y-4">
                            <div className="p-4 rounded-xl bg-black/30 border border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
                                <div className="space-y-1.5 w-full sm:w-auto flex-1">
                                    <Label htmlFor="nbGroups" className="text-xs">Nombre de poules</Label>
                                    <Input
                                        id="nbGroups"
                                        type="number"
                                        min={1}
                                        max={8}
                                        value={nbGroups}
                                        onChange={(e) => handleNbGroupsChange(parseInt(e.target.value) || 1)}
                                        className="bg-black/30 border-white/10 text-xs w-full"
                                    />
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="border-white/10 text-xs gap-1.5 bg-white/5 hover:bg-white/10 w-full sm:w-auto mt-2 sm:mt-5"
                                    onClick={handleShuffleIntoPools}
                                >
                                    <Shuffle className="size-3.5 text-cyan-400" />
                                    Mélange aléatoire rapide
                                </Button>
                            </div>

                            {/* Affichage des poules distinctes */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {Object.entries(pools).map(([poolName, rosters]) => (
                                    <div key={poolName} className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-3 shadow-md">
                                        <h5 className="font-bold text-xs text-cyan-400 uppercase tracking-wider flex items-center justify-between border-b border-white/5 pb-2">
                                            <span>{poolName}</span>
                                            <Badge variant="secondary" className="text-[10px] font-mono">{rosters.length} équipe(s)</Badge>
                                        </h5>

                                        <div className="space-y-2">
                                            {rosters.length === 0 ? (
                                                <p className="text-[11px] text-muted-foreground italic py-3 text-center border border-dashed border-white/5 rounded-lg">
                                                    Aucune équipe dans cette poule
                                                </p>
                                            ) : (
                                                rosters.map((team) => (
                                                    <div key={team.id} className="p-2 rounded-lg bg-white/5 border border-white/5 text-xs text-white flex items-center justify-between gap-2">
                                                        <span className="truncate font-medium">{team.name}</span>

                                                        {/* Sélecteur pour changer de poule manuellement */}
                                                        <select
                                                            value={poolName}
                                                            onChange={(e) => handleMoveTeamToPool(team, e.target.value)}
                                                            className="h-7 rounded bg-slate-900 border border-white/10 px-2 text-[11px] text-cyan-300 outline-none cursor-pointer"
                                                        >
                                                            {Object.keys(pools).map((pKey) => (
                                                                <option key={pKey} value={pKey}>
                                                                    {pKey}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* SECTION 3 : BRACKET / ARBRE D'ÉLIMINATION */}
                    {isBracketStage && (
                        <div className="space-y-4">
                            <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-purple-400">
                                    Ordre des Têtes de Série (Seeds)
                                </h4>
                                <p className="text-xs text-muted-foreground">
                                    Ajustez l&apos;ordre des équipes du premier tour (Seed 1 vs dernier, etc.). Les tours suivants se généreront automatiquement en TBD.
                                </p>
                            </div>

                            <div className="space-y-2 max-h-56 overflow-y-auto p-2 rounded-xl bg-black/30 border border-white/5">
                                {selectedTeams.map((team, index) => (
                                    <div
                                        key={team.id}
                                        className="p-2.5 rounded-lg bg-white/5 border border-white/5 text-xs text-white flex items-center justify-between"
                                    >
                                        <div className="flex items-center gap-3">
                                            <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30 text-[10px] font-mono">
                                                Seed #{index + 1}
                                            </Badge>
                                            <span className="font-semibold">{team.name}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 px-2 text-xs text-slate-300 hover:text-white hover:bg-white/10"
                                                disabled={index === 0}
                                                onClick={() => handleMoveSeed(index, 'up')}
                                            >
                                                ↑
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 px-2 text-xs text-slate-300 hover:text-white hover:bg-white/10"
                                                disabled={index === selectedTeams.length - 1}
                                                onClick={() => handleMoveSeed(index, 'down')}
                                            >
                                                ↓
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <DialogFooter className="border-t border-white/10 pt-4">
                    <Button
                        variant="outline"
                        onClick={onClose}
                        className="border-white/10 text-xs"
                    >
                        Annuler
                    </Button>
                    <Button
                        onClick={handleGenerate}
                        disabled={loading || selectedTeams.length === 0}
                        className="bg-cyan-500 text-slate-950 hover:bg-cyan-400 text-xs font-semibold gap-1.5"
                    >
                        <Play className="size-3.5" />
                        {loading ? "Génération en cours..." : "Générer / Régénérer les matchs"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}