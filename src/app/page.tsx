import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { AdminShell } from "@/components/layout/AdminShell";
import { getOperatorFromCookies } from "@/lib/auth";
import {
  getDashboardData,
  getRolesWithCounts,
  getSettings,
  getZonesWithCounts,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [dashboard, roles, zones, settings, operator] = await Promise.all([
    getDashboardData("all"),
    getRolesWithCounts(),
    getZonesWithCounts(),
    getSettings(),
    getOperatorFromCookies(),
  ]);

  const canWrite = Boolean(operator && operator.role !== "auditor");

  return (
    <AdminShell>
      <DashboardClient
        initialData={dashboard}
        roles={roles}
        allZones={zones}
        settings={settings}
        canWrite={canWrite}
      />
    </AdminShell>
  );
}
