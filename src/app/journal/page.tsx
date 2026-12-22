import { AuditClient } from "@/components/audit/AuditClient";
import { AdminShell } from "@/components/layout/AdminShell";
import { getAccessEvents, getAuditLogs } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  const [logs, events] = await Promise.all([getAuditLogs(150), getAccessEvents(150)]);

  return (
    <AdminShell>
      <AuditClient
        logs={logs}
        events={events}
        initialTab={sp.tab === "passages" ? "passages" : "admin"}
      />
    </AdminShell>
  );
}
