import { AdminShell } from "@/components/layout/AdminShell";
import { SettingsClient } from "@/components/settings/SettingsClient";
import { getOperatorFromCookies } from "@/lib/auth";
import { getAdminAccountsSafe, getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [settings, operators, operator] = await Promise.all([
    getSettings(),
    getAdminAccountsSafe(),
    getOperatorFromCookies(),
  ]);

  return (
    <AdminShell>
      <SettingsClient
        initialSettings={settings}
        operators={operators}
        isSuperAdmin={operator?.role === "super_admin"}
      />
    </AdminShell>
  );
}
