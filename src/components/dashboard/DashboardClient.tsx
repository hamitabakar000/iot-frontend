"use client";

import {
  ACCOUNT_TYPE_LABELS,
  AUDIT_ACTION_LABELS,
  formatDateTimeFr,
  SITES,
} from "@/lib/constants";
import type { DashboardDTO, RoleDTO, SettingsDTO, UserDTO, ZoneDTO } from "@/lib/types";
import {
  Activity,
  ArrowRight,
  Building2,
  Clock,
  FileSpreadsheet,
  ShieldCheck,
  ShieldOff,
  UserCheck,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DoorModeBadge,
  SecurityLevelBadge,
  SeverityBadge,
  UserAvatar,
} from "../ui/StatusBadges";
import { AddUserDrawer } from "../users/AddUserDrawer";
import { AuthorizeUserModal } from "../users/AuthorizeUserModal";
import { RevokeUserModal } from "../users/RevokeUserModal";
import { AccessTrafficChart } from "./AccessTrafficChart";

interface DashboardClientProps {
  initialData: DashboardDTO;
  roles: RoleDTO[];
  allZones: ZoneDTO[];
  settings: SettingsDTO;
  canWrite: boolean;
}

export function DashboardClient({
  initialData,
  roles,
  allZones,
  settings,
  canWrite,
}: DashboardClientProps) {
  const router = useRouter();
  const [data, setData] = useState<DashboardDTO>(initialData);
  const [site, setSite] = useState<string>(initialData.site || "all");
  const [loadingSite, setLoadingSite] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [authorizeTarget, setAuthorizeTarget] = useState<UserDTO | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<UserDTO | null>(null);

  async function refreshDashboard(nextSite = site) {
    setLoadingSite(true);
    try {
      const res = await fetch(`/api/dashboard?site=${encodeURIComponent(nextSite)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as DashboardDTO;
        setData(json);
      }
      router.refresh();
    } finally {
      setLoadingSite(false);
    }
  }

  function handleSiteChange(nextSite: string) {
    setSite(nextSite);
    void refreshDashboard(nextSite);
  }

  const denialRate =
    data.kpis.events7d > 0
      ? ((data.kpis.denied7d / data.kpis.events7d) * 100).toFixed(1).replace(".", ",")
      : "0,0";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Tableau de bord
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Supervision des accès, validations en attente et activité des lecteurs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Building2 className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <select
              aria-label="Filtrer par site"
              value={site}
              onChange={(e) => handleSiteChange(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-9 text-xs font-medium text-slate-700 shadow-2xs focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            >
              <option value="all">Tous les sites</option>
              {SITES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <Link
            href="/specifications"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shadow-2xs hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-slate-500" />
            Tableaux UX
          </Link>
          <button
            type="button"
            disabled={!canWrite}
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-xs hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            Ajouter un utilisateur
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div
        className={`grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-4 ${
          loadingSite ? "opacity-60" : "opacity-100"
        }`}
      >
        <Link
          href="/utilisateurs?status=autorise"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Utilisateurs autorisés</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {data.kpis.authorized}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Sur {data.kpis.totalUsers} comptes enregistrés
          </p>
        </Link>

        <Link
          href="/utilisateurs?status=en_attente"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition-colors hover:border-amber-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Demandes en attente</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {data.kpis.pending}
          </p>
          <p className="mt-1 text-xs font-medium text-amber-700">
            {data.kpis.pending > 0 ? "À valider ou refuser →" : "Aucune demande bloquée"}
          </p>
        </Link>

        <Link
          href="/utilisateurs?status=revoque"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Accès révoqués</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
              <ShieldOff className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {data.kpis.revoked}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            + {data.kpis.suspended} suspendu{data.kpis.suspended > 1 ? "s" : ""} temporairement
          </p>
        </Link>

        <Link
          href="/journal?tab=passages"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Passages (7 jours)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {data.kpis.events7d}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            <span className="font-medium text-rose-700">{data.kpis.denied7d} refus</span> (
            {denialRate} %)
          </p>
        </Link>
      </div>

      {/* Middle Row: Chart + Pending Queue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Flux de passages aux lecteurs
              </h2>
              <p className="text-xs text-slate-500">
                7 derniers jours · {data.kpis.granted7d} accordés, {data.kpis.denied7d} refusés
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-700" />
                Accordés
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" />
                Refusés
              </span>
            </div>
          </div>
          <AccessTrafficChart data={data.chart} />
        </section>

        <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Validations en attente
              </h2>
              <p className="text-xs text-slate-500">
                Actions rapides d&apos;autorisation ou de refus
              </p>
            </div>
            <Link
              href="/utilisateurs?status=en_attente"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Tout voir
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex-1 divide-y divide-slate-100">
            {data.pendingUsers.length === 0 ? (
              <div className="flex h-full min-h-48 flex-col items-center justify-center px-6 py-8 text-center">
                <ShieldCheck className="h-8 w-8 text-emerald-600" />
                <p className="mt-2 text-sm font-medium text-slate-900">
                  Toutes les demandes sont traitées
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Aucun utilisateur n&apos;attend d&apos;autorisation sur ce périmètre.
                </p>
              </div>
            ) : (
              data.pendingUsers.map((u) => {
                const wantsCritical = u.zones.some((z) => z.securityLevel === "critique");
                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        firstName={u.firstName}
                        lastName={u.lastName}
                        email={u.email}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/utilisateurs/${u.id}`}
                            className="truncate text-sm font-medium text-slate-900 hover:text-blue-700"
                          >
                            {u.firstName} {u.lastName}
                          </Link>
                          {wantsCritical && (
                            <span className="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200">
                              Critique
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">
                          {ACCOUNT_TYPE_LABELS[u.accountType]} · {u.zones.length} zone(s) ·{" "}
                          {u.site.split(" ")[0]}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canWrite}
                        onClick={() => setAuthorizeTarget(u)}
                        className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                      >
                        Autoriser
                      </button>
                      <button
                        type="button"
                        disabled={!canWrite}
                        onClick={() => setRevokeTarget(u)}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-rose-700 hover:border-rose-200 hover:bg-rose-50 disabled:opacity-40"
                      >
                        Refuser
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Audit + Zones Status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white shadow-2xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Dernières actions d&apos;administration
            </h2>
            <Link
              href="/journal"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Journal complet
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {data.recentAudit.map((log) => (
              <li key={log.id} className="flex items-start justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={log.severity} />
                    <span className="text-xs font-semibold text-slate-900">
                      {AUDIT_ACTION_LABELS[log.action]}
                    </span>
                    <span className="truncate text-xs text-slate-500">· {log.targetLabel}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-600">{log.summary}</p>
                </div>
                <div className="shrink-0 text-right text-[11px] text-slate-400 tabular-nums">
                  <p>{formatDateTimeFr(log.createdAt)}</p>
                  <p className="text-slate-500">{log.actorName}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-2xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">État des zones</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {data.kpis.activeZones}/{data.kpis.totalZones} opérationnelles
                {data.kpis.alertZones > 0 ? ` · ${data.kpis.alertZones} en alerte` : ""}
              </p>
            </div>
            <Link
              href="/zones"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Gérer
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {data.zones.slice(0, 6).map((z) => (
              <li key={z.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 font-mono text-[11px] font-medium whitespace-nowrap text-slate-500">
                      {z.code}
                    </span>
                    <span className="truncate text-xs font-semibold text-slate-900">{z.name}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500 tabular-nums">
                    {z.site.split(" ")[0]} · {z.authorizedCount} habilité
                    {z.authorizedCount > 1 ? "s" : ""} · {z.currentOccupancy}/{z.capacity}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <SecurityLevelBadge level={z.securityLevel} />
                  <DoorModeBadge mode={z.doorMode} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Modals */}
      <AddUserDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        roles={roles}
        zones={allZones}
        settings={settings}
        onCreated={() => void refreshDashboard()}
      />
      <AuthorizeUserModal
        user={authorizeTarget}
        onClose={() => setAuthorizeTarget(null)}
        roles={roles}
        zones={allZones}
        settings={settings}
        onAuthorized={() => void refreshDashboard()}
      />
      <RevokeUserModal
        user={revokeTarget}
        onClose={() => setRevokeTarget(null)}
        settings={settings}
        onRevoked={() => void refreshDashboard()}
      />
    </div>
  );
}
