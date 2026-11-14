import { Suspense } from "react"
import { redirect } from "next/navigation"
import { createClient } from "@/utils/supabase/server"
import { connection } from "next/server"
import { getClubsByUser } from "@/app/actions/club.actions"
import NewTeamClient from "./content"

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RequestTimeContent />
    </Suspense>
  )
}

async function RequestTimeContent() {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  // Récupération des clubs de l'utilisateur côté serveur
  const clubsResponse = await getClubsByUser()
  const clubs = clubsResponse.success && clubsResponse.clubs ? clubsResponse.clubs : []

  return <NewTeamClient clubs={clubs} />
}