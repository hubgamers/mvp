"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Check, X, AlertCircle, CheckCircle2 } from "lucide-react"
import { acceptInvitation, refuseInvitation } from "@/app/actions/invitation.actions"

interface InvitationsClientProps {
  invitations: Array<{
    id: string
    code: string
    target_type_code: string
    invitation_target_types?: { label: string } | null
    expires_at: Date | string | null
    users?: { display_name: string | null } | null
  }>
}

export function InvitationsClientRoster({ invitations }: InvitationsClientProps) {
  const router = useRouter()
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ id: string; text: string; error: boolean } | null>(null)

  const handleQuickAction = async (code: string, id: string, action: "ACCEPT" | "REFUSE") => {
    setLoadingId(id)
    setFeedback(null)

    try {
      const res = action === "ACCEPT" ? await acceptInvitation(code) : await refuseInvitation(code)
      if (res.success) {
        setFeedback({ id, text: res.message, error: false })
        router.refresh()
      } else {
        setFeedback({ id, text: res.message, error: true })
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Erreur lors du traitement."
      setFeedback({ id, text: errorMessage, error: true })
    } finally {
      setLoadingId(null)
    }
  }

  if (invitations.length === 0) {
    return (
      <div className="p-8 rounded-xl border border-dashed border-white/10 bg-black/20 text-center text-xs text-muted-foreground">
        Aucune invitation en attente pour le moment.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {invitations.map((inv) => (
        <div
          key={inv.id}
          className="p-4 rounded-xl bg-card/40 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] font-mono uppercase">
                {inv.invitation_target_types?.label || inv.target_type_code}
              </Badge>
              <span className="font-mono text-xs text-cyan-400 font-bold">{inv.code}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              Invité par <strong className="text-white">{inv.users?.display_name || "Un membre"}</strong>
              {inv.expires_at && ` · Expire le ${new Date(inv.expires_at).toLocaleDateString("fr-FR")}`}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={loadingId === inv.id}
                onClick={() => handleQuickAction(inv.code, inv.id, "ACCEPT")}
                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                <Check className="size-3 mr-1" />
                Accepter
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={loadingId === inv.id}
                onClick={() => handleQuickAction(inv.code, inv.id, "REFUSE")}
                className="h-8 text-xs border-red-500/20 text-red-400 hover:bg-red-500/10"
              >
                <X className="size-3 mr-1" />
                Décliner
              </Button>
            </div>

            {feedback && feedback.id === inv.id && (
              <div
                className={`p-2 rounded-lg border text-xs flex items-center gap-2 ${
                  feedback.error
                    ? "border-red-500/20 bg-red-500/10 text-red-400"
                    : "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                }`}
              >
                {feedback.error ? <AlertCircle className="size-4 shrink-0" /> : <CheckCircle2 className="size-4 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}