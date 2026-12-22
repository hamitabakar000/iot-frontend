import { getOperatorFromCookies } from "@/lib/auth";
import { getUserStatusCounts } from "@/lib/queries";
import type { ReactNode } from "react";
import { AppShell } from "./AppShell";

export async function AdminShell({ children }: { children: ReactNode }) {
  const [operator, counts] = await Promise.all([
    getOperatorFromCookies(),
    getUserStatusCounts(),
  ]);

  return (
    <AppShell operator={operator} pendingCount={counts.en_attente}>
      {children}
    </AppShell>
  );
}
