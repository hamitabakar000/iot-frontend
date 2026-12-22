"use client";

import {
  ACCOUNT_TYPE_LABELS,
  csvEscape,
  DEPARTMENTS,
  formatDateFr,
  SITES,
  USER_STATUS_META,
} from "@/lib/constants";
import type { RoleDTO, SettingsDTO, UserDTO, ZoneDTO } from "@/lib/types";
import {
  Download,
  Eye,
  PauseCircle,
  Pencil,
  Search,
  ShieldCheck,
  ShieldOff,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BadgeStatePill, UserAvatar, UserStatusBadge } from "../ui/StatusBadges";
import { AddUserDrawer } from "./AddUserDrawer";
import { AuthorizeUserModal } from "./AuthorizeUserModal";
import { EditUserModal } from "./EditUserModal";
import { RevokeUserModal } from "./RevokeUserModal";

interface UsersClientProps {
  initialUsers: UserDTO[];
  initialStatus: string;
  roles: RoleDTO[];
  zones: ZoneDTO[];
  settings: SettingsDTO;
  canWrite: boolean;
}

export function UsersClient({
  initialUsers,
  initialStatus,
  roles,
  zones,
  settings,
  canWrite,
}: UsersClientProps) {
  const router = useRouter();
  const [users, setUsers] = useState<UserDTO[]>(initialUsers);
  const [statusTab, setStatusTab] = useState<string>(initialStatus || "all");
  const [query, setQuery] = useState("");
  const [siteFilter, setSiteFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [deptFilter, setDeptFilter] = useState("all");

  const [addOpen, setAddOpen] = useState(false);
  const [authorizeTarget, setAuthorizeTarget] = useState<UserDTO | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<{
    user: UserDTO;
    mode: "revoque" | "suspendu";
  } | null>(null);
  const [editTarget, setEditTarget] = useState<UserDTO | null>(null);

  async function reloadUsers() {
    const res = await fetch("/api/users", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { users: UserDTO[] };
      setUsers(json.users);
    }
    router.refresh();
  }

  const counts = useMemo(() => {
    const c = { all: users.length, autorise: 0, en_attente: 0, revoque: 0, suspendu: 0 };
    for (const u of users) c[u.status] += 1;
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (statusTab !== "all" && u.status !== statusTab) return false;
      if (siteFilter !== "all" && u.site !== siteFilter) return false;
      if (roleFilter !== "all" && u.roleId !== roleFilter) return false;
      if (deptFilter !== "all" && u.department !== deptFilter) return false;
      if (q) {
        const hay = `${u.firstName} ${u.lastName} ${u.email} ${u.badgeUid} ${u.department} ${u.roleName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, statusTab, siteFilter, roleFilter, deptFilter, query]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    siteFilter !== "all" ||
    roleFilter !== "all" ||
    deptFilter !== "all";

  function exportCsv() {
    const headers = [
      "Prénom",
      "Nom",
      "E-mail",
      "Type",
      "Service",
      "Site",
      "Badge",
      "État badge",
      "Profil",
      "Statut",
      "Zones",
      "Expiration",
    ];
    const rows = filtered.map((u) =>
      [
        u.firstName,
        u.lastName,
        u.email,
        ACCOUNT_TYPE_LABELS[u.accountType],
        u.department,
        u.site,
        u.badgeUid,
        u.badgeStatus,
        u.roleName,
        USER_STATUS_META[u.status].label,
        u.zones.map((z) => z.code).join(" "),
        u.validUntil ? formatDateFr(u.validUntil) : "Permanent",
      ]
        .map(csvEscape)
        .join(";")
    );
    const csv = `\uFEFF${headers.map(csvEscape).join(";")}\n${rows.join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sentinelle-utilisateurs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs = [
    { key: "all", label: "Tous", count: counts.all },
    { key: "autorise", label: "Autorisés", count: counts.autorise },
    { key: "en_attente", label: "En attente", count: counts.en_attente },
    { key: "suspendu", label: "Suspendus", count: counts.suspendu },
    { key: "revoque", label: "Révoqués", count: counts.revoque },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Gestion des utilisateurs
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ajoutez, autorisez, suspendez ou révoquez les porteurs de badge et leurs zones
            d&apos;accès.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shadow-2xs hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-slate-500" />
            Exporter CSV
          </button>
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

      {/* Main Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 px-4 pt-2">
          {tabs.map((t) => {
            const active = statusTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatusTab(t.key)}
                className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {t.label}
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                    active ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher par nom, e-mail, n° de badge ou service…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrer par site"
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="all">Tous les sites</option>
              {SITES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par profil"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="all">Tous les profils</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par service"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="all">Tous les services</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSiteFilter("all");
                  setRoleFilter("all");
                  setDeptFilter("all");
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
                Réinitialiser
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pr-3 pl-4">Utilisateur</th>
                <th className="px-3 py-3">Badge & service</th>
                <th className="px-3 py-3">Profil & zones</th>
                <th className="px-3 py-3">Statut</th>
                <th className="px-3 py-3">Validité</th>
                <th className="py-3 pr-4 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <Users className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-800">
                      Aucun utilisateur trouvé
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Modifiez vos critères de recherche ou ajoutez un nouveau porteur de badge.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="py-3 pr-3 pl-4">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          firstName={u.firstName}
                          lastName={u.lastName}
                          email={u.email}
                          size="sm"
                        />
                        <div className="max-w-[155px] min-w-0">
                          <Link
                            href={`/utilisateurs/${u.id}`}
                            className="block truncate text-[13px] font-semibold text-slate-900 hover:text-blue-700"
                          >
                            {u.firstName} {u.lastName}
                          </Link>
                          <p className="truncate text-[11px] text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-2.5 py-3">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className="font-mono text-[11px] font-medium whitespace-nowrap text-slate-800">
                          {u.badgeUid}
                        </span>
                        <BadgeStatePill status={u.badgeStatus} />
                      </div>
                      <p className="mt-0.5 max-w-[155px] truncate text-[11px] text-slate-500">
                        {u.department} · {u.site.split(" ")[0]}
                      </p>
                    </td>
                    <td className="px-2.5 py-3">
                      <p className="max-w-[130px] truncate font-medium text-slate-800">
                        {u.roleName}
                      </p>
                      <p className="mt-0.5 text-[11px] whitespace-nowrap text-slate-500 tabular-nums">
                        {ACCOUNT_TYPE_LABELS[u.accountType]} · {u.zones.length} zone
                        {u.zones.length > 1 ? "s" : ""}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <UserStatusBadge status={u.status} />
                      {u.scheduledRevocationAt && (
                        <p className="mt-1 text-[10px] font-medium whitespace-nowrap text-amber-700">
                          Révoc. {formatDateFr(u.scheduledRevocationAt)}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[11px] whitespace-nowrap text-slate-600 tabular-nums">
                      {u.status === "suspendu" && u.suspendUntil ? (
                        <span>Reprise {formatDateFr(u.suspendUntil)}</span>
                      ) : u.validUntil ? (
                        <span>{formatDateFr(u.validUntil)}</span>
                      ) : (
                        <span className="text-slate-500">Permanent</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 pl-3">
                      <div className="flex items-center justify-end gap-1">
                        {u.status !== "autorise" ? (
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => setAuthorizeTarget(u)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white whitespace-nowrap hover:bg-emerald-700 disabled:opacity-40"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {u.status === "revoque" || u.status === "suspendu"
                              ? "Ré-autoriser"
                              : "Autoriser"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => setAuthorizeTarget(u)}
                            title="Ajuster les zones et la validité"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 whitespace-nowrap hover:bg-slate-100 disabled:opacity-40"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                            Accès
                          </button>
                        )}

                        {u.status === "autorise" && (
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => setRevokeTarget({ user: u, mode: "suspendu" })}
                            title="Suspendre temporairement"
                            aria-label={`Suspendre ${u.firstName} ${u.lastName}`}
                            className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-40"
                          >
                            <PauseCircle className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {u.status !== "revoque" && (
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => setRevokeTarget({ user: u, mode: "revoque" })}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 whitespace-nowrap hover:bg-rose-100 disabled:opacity-40"
                          >
                            <ShieldOff className="h-3.5 w-3.5" />
                            Révoquer
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={!canWrite}
                          onClick={() => setEditTarget(u)}
                          title="Modifier la fiche"
                          aria-label={`Modifier ${u.firstName} ${u.lastName}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>

                        <Link
                          href={`/utilisateurs/${u.id}`}
                          title="Voir la fiche détaillée"
                          aria-label={`Voir la fiche de ${u.firstName} ${u.lastName}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/40 px-4 py-2.5 text-xs text-slate-500 tabular-nums">
          <span>
            {filtered.length} utilisateur{filtered.length > 1 ? "s" : ""} affiché
            {filtered.length > 1 ? "s" : ""} sur {users.length}
          </span>
          <span>Annuaire synchronisé en temps réel</span>
        </div>
      </div>

      {/* Drawers & Modals */}
      <AddUserDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        roles={roles}
        zones={zones}
        settings={settings}
        onCreated={() => void reloadUsers()}
      />
      <AuthorizeUserModal
        user={authorizeTarget}
        onClose={() => setAuthorizeTarget(null)}
        roles={roles}
        zones={zones}
        settings={settings}
        onAuthorized={() => void reloadUsers()}
      />
      <RevokeUserModal
        user={revokeTarget?.user ?? null}
        initialMode={revokeTarget?.mode ?? "revoque"}
        onClose={() => setRevokeTarget(null)}
        settings={settings}
        onRevoked={() => void reloadUsers()}
      />
      <EditUserModal
        user={editTarget}
        roles={roles}
        onClose={() => setEditTarget(null)}
        onUpdated={() => void reloadUsers()}
      />
    </div>
  );
}
