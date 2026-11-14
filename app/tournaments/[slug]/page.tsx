import { Suspense, type ComponentProps } from "react"
import PageContent from "./content"
import { connection } from "next/server"
export { generateMetadata } from "./content"

export default function Page(props: ComponentProps<typeof PageContent>) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RequestTimeContent {...props} />
    </Suspense>
  )
}

async function RequestTimeContent(props: ComponentProps<typeof PageContent>) {
  await connection()
  return <PageContent {...props} />
}
