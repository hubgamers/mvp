import { type ReactNode, Suspense } from "react";
import { QuotaGate } from "@/components/plans/quota-gate";
import { connection } from "next/server";

export default function NewTeamLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="flex flex-1 items-center justify-center p-8">Chargement...</div>}>
      <DynamicTeamLayoutContent>
        {children}
      </DynamicTeamLayoutContent>
    </Suspense>
  );
}

async function DynamicTeamLayoutContent({ children }: { children: ReactNode }) {
  // `connection()` est maintenant exécuté à l'intérieur d'un composant enveloppé par Suspense
  await connection();

  return (
    <QuotaGate category="club" quota="lineups">
      {children}
    </QuotaGate>
  );
}