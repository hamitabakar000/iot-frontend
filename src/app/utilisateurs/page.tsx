import { AdminShell } from "@/components/layout/AdminShell";
import { UsersClient } from "@/components/users/UsersClient";
import { getOperatorFromCookies } from "@/lib/auth";
import {
  getRolesWithCounts,
  getSettings,
  getUsersWithRelations,
  getZonesWithCounts,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const sp = await searchParams;
  const [users, roles, zones, settings, operator] = await Promise.all([
    getUsersWithRelations(),
    getRolesWithCounts(),
    getZonesWithCounts(),
    getSettings(),
    getOperatorFromCookies(),
  ]);

  const canWrite = Boolean(operator && operator.role !== "auditor");
  const validStatuses = ["all", "autorise", "en_attente", "revoque", "suspendu"];
  const initialStatus = sp.status && validStatuses.includes(sp.status) ? sp.status : "all";

  return (
    <AdminShell>
      <UsersClient
        initialUsers={users}
        initialStatus={initialStatus}
        roles={roles}
        zones={zones}
        settings={settings}
        canWrite={canWrite}
      />
    </AdminShell>
  );
}
