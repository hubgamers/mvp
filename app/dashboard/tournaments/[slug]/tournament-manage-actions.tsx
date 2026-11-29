"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, X, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { removeTournamentRegistration, saveTournamentRegistration } from "@/app/actions/tournament-registration.actions"

interface TournamentManageActionsProps {
  tournamentId: string
  tournamentSlug: string
  rosterId: string
  currentStatus: string
  checkedIn: boolean
}

export function TournamentManageActions({
  tournamentId,
  tournamentSlug,
  rosterId,
  currentStatus,
  checkedIn,
}: TournamentManageActionsProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleUpdateStatus = async (statusCode: string) => {
    setLoading(true)
    try {
      await saveTournamentRegistration({
        tournament_id: tournamentId,
        tournament_slug: tournamentSlug,
        roster_id: rosterId,
        status_code: statusCode,
        checked_in: checkedIn,
      })
      router.refresh()
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteReg = async (roster_id: string, tournament_id: string) => {
    setLoading(true)
    try {
      await removeTournamentRegistration({
        roster_id,
        tournament_id
      });
      router.refresh()
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      {currentStatus == "PENDING" && (
        <Button
          size="sm"
          disabled={loading}
          onClick={() => handleUpdateStatus("CONFIRMED")}
          className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white"
        >
          {loading ? <Loader2 className="size-3 animate-spin" /> : <Check className="size-3 mr-1" />}
          Valider
        </Button>
      )}

      {currentStatus == "PENDING" && (
        <Button
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={() => handleUpdateStatus("REJECTED")}
          className="h-8 text-xs border-red-500/20 text-red-400 hover:bg-red-500/10"
        >
          {loading ? <Loader2 className="size-3 animate-spin" /> : <X className="size-3 mr-1" />}
          Refuser
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        disabled={loading}
        onClick={() => handleDeleteReg(rosterId, tournamentId)}
        className="h-8 text-xs border-red-500/20 text-red-400 hover:bg-red-500/10"
      >
        {loading ? <Loader2 className="size-3 animate-spin" /> : <X className="size-3 mr-1" />}
        Supprimer
      </Button>
    </div>

  )
}
