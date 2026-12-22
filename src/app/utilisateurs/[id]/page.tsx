import { AdminShell } from "@/components/layout/AdminShell";
import { UserDetailClient } from "@/components/users/UserDetailClient";
import { db } from "@/db";
import { accessEvents, auditLogs } from "@/db/schema";
import { getOperatorFromCookies } from "@/lib/auth";
import {
  getRolesWithCounts,
  getSettings,
  getUserById,
  getZonesWithCounts,
} from "@/lib/queries";
import { isValidUuid } from "@/lib/validation";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();

  const [user, roles, zones, settings, operator, logs, events] = await Promise.all([
    getUserById(id),
    getRolesWithCounts(),
    getZonesWithCounts(),
    getSettings(),
    getOperatorFromCookies(),
    db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(30),
    db
      .select()
      .from(accessEvents)
      .where(eq(accessEvents.userId, id))
      .orderBy(desc(accessEvents.occurredAt))
      .limit(30),
  ]);

  if (!user) notFound();

  return (
    <AdminShell>
      <UserDetailClient
        initialUser={user}
        initialLogs={logs.map((l) => ({
          ...l,
          metadata: l.metadata ?? null,
          createdAt: l.createdAt.toISOString(),
        }))}
        initialEvents={events.map((e) => ({
          ...e,
          occurredAt: e.occurredAt.toISOString(),
        }))}
        roles={roles}
        zones={zones}
        settings={settings}
        canWrite={Boolean(operator && operator.role !== "auditor")}
        isSuperAdmin={operator?.role === "super_admin"}
      />
    </AdminShell>
  );
}
