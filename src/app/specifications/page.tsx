import { AdminShell } from "@/components/layout/AdminShell";
import { SpecificationsClient } from "@/components/specs/SpecificationsClient";
import { getOperatorFromCookies } from "@/lib/auth";
import {
  getRolesWithCounts,
  getSettings,
  getUsersWithRelations,
  getZonesWithCounts,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SpecificationsPage() {
  const [users, roles, zones, settings, operator] = await Promise.all([
    getUsersWithRelations(),
    getRolesWithCounts(),
    getZonesWithCounts(),
    getSettings(),
    getOperatorFromCookies(),
  ]);

  const samplePendingUser = users.find((u) => u.status === "en_attente") ?? null;
  const sampleAuthorizedUser = users.find((u) => u.status === "autorise") ?? null;

  return (
    <AdminShell>
      <SpecificationsClient
        samplePendingUser={samplePendingUser}
        sampleAuthorizedUser={sampleAuthorizedUser}
        sampleAnyUserId={users[0]?.id ?? null}
        roles={roles}
        zones={zones}
        settings={settings}
        canWrite={Boolean(operator && operator.role !== "auditor")}
      />
    </AdminShell>
  );
}
