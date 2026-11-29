"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArchiveRestore } from "lucide-react"
import { reactivateTournament } from "@/app/actions/tournament.actions"
import { Button } from "@/components/ui/button"

export default function TournamentRestoreButton({ tournamentId }: { tournamentId: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleReactivate = async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await reactivateTournament(tournamentId)
      if (!result.success) {
        setError(result.message)
        return
      }

      router.push("/dashboard/tournaments")
      router.refresh()
    } catch (reactivationError) {
      setError(
        reactivationError instanceof Error
          ? reactivationError.message
          : "Erreur lors de la réactivation du tournoi."
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" size="sm" variant="outline" onClick={handleReactivate} disabled={loading}>
        <ArchiveRestore className="mr-1.5 size-3.5" />
        {loading ? "Réactivation..." : "Réactiver"}
      </Button>
      {error && <p role="alert" className="max-w-52 text-right text-xs text-red-400">{error}</p>}
    </div>
  )
}
