import { Suspense } from "react"
import PageContent from "./content"
import { connection } from "next/server"
export { metadata } from "./content"

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RequestTimeContent />
    </Suspense>
  )
}

async function RequestTimeContent() {
  await connection()
  return <PageContent />
}
