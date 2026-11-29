import { Suspense, type ReactNode } from "react";
import { QuotaGate } from "@/components/plans/quota-gate";
import { connection } from "next/server";

export default function NewTournamentLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <NewTournamentLayoutContent>
        {children}
      </NewTournamentLayoutContent>
    </Suspense>
  );
}

async function NewTournamentLayoutContent({ children }: { children: ReactNode }) {
  await connection()
  return (
    <QuotaGate category="organizer" quota="activeTournaments">
      {children}
    </QuotaGate>
  )
}