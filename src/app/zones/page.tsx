import { AdminShell } from "@/components/layout/AdminShell";
import { ZonesClient } from "@/components/zones/ZonesClient";
import { getOperatorFromCookies } from "@/lib/auth";
import { getUsersWithRelations, getZonesWithCounts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ZonesPage() {
  const [zones, users, operator] = await Promise.all([
    getZonesWithCounts(),
    getUsersWithRelations(),
    getOperatorFromCookies(),
  ]);

  return (
    <AdminShell>
      <ZonesClient
        initialZones={zones}
        users={users}
        canWrite={Boolean(operator && operator.role !== "auditor")}
      />
    </AdminShell>
  );
}
