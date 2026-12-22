import { AdminShell } from "@/components/layout/AdminShell";
import { RolesClient } from "@/components/roles/RolesClient";
import { getOperatorFromCookies } from "@/lib/auth";
import { getRolesWithCounts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function RolesPage() {
  const [roles, operator] = await Promise.all([
    getRolesWithCounts(),
    getOperatorFromCookies(),
  ]);

  return (
    <AdminShell>
      <RolesClient
        initialRoles={roles}
        canWrite={Boolean(operator && operator.role !== "auditor")}
      />
    </AdminShell>
  );
}
