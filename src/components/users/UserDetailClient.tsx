"use client";

import {
  ACCOUNT_TYPE_LABELS,
  AUDIT_ACTION_LABELS,
  formatDateFr,
  formatDateTimeFr,
} from "@/lib/constants";
import type {
  AccessEventDTO,
  AuditLogDTO,
  RoleDTO,
  SettingsDTO,
  UserDTO,
  ZoneDTO,
} from "@/lib/types";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  CreditCard,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Wifi,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BadgeStatePill,
  DoorModeBadge,
  SecurityLevelBadge,
  SeverityBadge,
  UserAvatar,
  UserStatusBadge,
} from "../ui/StatusBadges";
import { useToast } from "../ui/ToastProvider";
import { AuthorizeUserModal } from "./AuthorizeUserModal";
import { EditUserModal } from "./EditUserModal";
import { RevokeUserModal } from "./RevokeUserModal";

interface UserDetailClientProps {
  initialUser: UserDTO;
  initialLogs: AuditLogDTO[];
  initialEvents: AccessEventDTO[];
  roles: RoleDTO[];
  zones: ZoneDTO[];
  settings: SettingsDTO;
  canWrite: boolean;
  isSuperAdmin: boolean;
}

export function UserDetailClient({
  initialUser,
  initialLogs,
  initialEvents,
  roles,
  zones,
  settings,
  canWrite,
  isSuperAdmin,
}: UserDetailClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [user, setUser] = useState<UserDTO>(initialUser);
  const [logs, setLogs] = useState<AuditLogDTO[]>(initialLogs);
  const [events, setEvents] = useState<AccessEventDTO[]>(initialEvents);

  const [authOpen, setAuthOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const res = await fetch(`/api/users/${user.id}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setUser(json.user);
      setLogs(json.auditLogs);
      setEvents(json.accessEvents);
    }
    router.refresh();
  }

  async function handleRenewBadge() {
    setBusy(true);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ renewBadge: true }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ variant: "error", title: "Échec", description: payload.error });
        return;
      }
      notify({
        variant: "success",
        title: "Badge renouvelé",
        description: payload.message,
      });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ variant: "error", title: "Suppression refusée", description: payload.error });
        return;
      }
      notify({
        variant: "info",
        title: "Fiche supprimée",
        description: payload.message,
      });
      router.push("/utilisateurs");
      router.refresh();
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Link
        href="/utilisateurs"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Retour à la gestion des utilisateurs
      </Link>

      {/* Header card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <UserAvatar
              firstName={user.firstName}
              lastName={user.lastName}
              email={user.email}
              size="lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-semibold text-slate-900">
                  {user.firstName} {user.lastName}
                </h1>
                <UserStatusBadge status={user.status} />
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {ACCOUNT_TYPE_LABELS[user.accountType]}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {user.email}
                </span>
                {user.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {user.phone}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  {user.department} · {user.site}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canWrite}
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Pencil className="h-3.5 w-3.5" />
              Modifier
            </button>
            <button
              type="button"
              disabled={!canWrite}
              onClick={() => setAuthOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
            >
              <ShieldCheck className="h-4 w-4" />
              {user.status === "autorise" ? "Ajuster les accès" : "Autoriser l'accès"}
            </button>
            {user.status !== "revoque" && (
              <button
                type="button"
                disabled={!canWrite}
                onClick={() => setRevokeOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
              >
                <ShieldOff className="h-4 w-4" />
                Révoquer / Suspendre
              </button>
            )}
          </div>
        </div>

        {(user.status === "revoque" || user.status === "suspendu" || user.scheduledRevocationAt) && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
              user.status === "revoque"
                ? "border-rose-200 bg-rose-50 text-rose-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                {user.status === "revoque"
                  ? `Accès révoqué — ${user.revocationReason || "Motif enregistré"}`
                  : user.status === "suspendu"
                    ? `Accès suspendu jusqu'au ${formatDateFr(user.suspendUntil)} — ${user.revocationReason || ""}`
                    : `Révocation programmée le ${formatDateFr(user.scheduledRevocationAt)}`}
              </p>
              {user.revocationDetails && <p className="mt-0.5">{user.revocationDetails}</p>}
              {user.revokedBy && (
                <p className="mt-1 text-[11px] opacity-80">
                  Par {user.revokedBy} le {formatDateTimeFr(user.revokedAt)}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Badge + Zones */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Visual RFID Badge Card */}
        <section className="space-y-4 lg:col-span-5">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 p-5 text-white shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <CreditCard className="h-4 w-4 text-blue-400" />
                Badge NFC / DESFire EV3
              </div>
              <Wifi className="h-4 w-4 rotate-90 text-slate-400" />
            </div>
            <p className="mt-6 font-mono text-xl font-semibold tracking-wider tabular-nums">
              {user.badgeUid}
            </p>
            <div className="mt-5 flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] tracking-wider text-slate-400 uppercase">Titulaire</p>
                <p className="text-sm font-medium">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-[11px] text-slate-400">{user.roleName}</p>
              </div>
              <BadgeStatePill status={user.badgeStatus} />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  Plage horaire
                </dt>
                <dd className="font-medium text-slate-800">{user.schedule}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  Validité
                </dt>
                <dd className="font-medium text-slate-800 tabular-nums">
                  {formatDateFr(user.validFrom)} →{" "}
                  {user.validUntil ? formatDateFr(user.validUntil) : "Permanent"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Dernier passage</dt>
                <dd className="text-slate-700 tabular-nums">
                  {formatDateTimeFr(user.lastAccessAt)}
                </dd>
              </div>
              {user.authorizedBy && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Validé par</dt>
                  <dd className="text-slate-700">
                    {user.authorizedBy} ({formatDateFr(user.authorizedAt)})
                  </dd>
                </div>
              )}
              {user.approvalNote && (
                <div className="border-t border-slate-100 pt-2">
                  <dt className="text-slate-500">Note d&apos;approbation</dt>
                  <dd className="mt-0.5 text-slate-700">{user.approvalNote}</dd>
                </div>
              )}
            </dl>
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                disabled={!canWrite || busy}
                onClick={handleRenewBadge}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Renouveler le badge
              </button>
              {isSuperAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Supprimer
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Authorized Zones */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-2xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {user.status === "en_attente"
                  ? "Zones demandées (en attente)"
                  : "Zones d'accès attribuées"}
              </h2>
              <p className="text-xs text-slate-500">
                {user.zones.length} point(s) d&apos;accès rattaché(s) à ce badge
              </p>
            </div>
            <Link
              href="/zones"
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Tester au lecteur →
            </Link>
          </div>
          {user.zones.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700">Aucune zone attribuée</p>
              <p className="mt-1 text-xs text-slate-500">
                {user.status === "revoque"
                  ? "Toutes les autorisations ont été retirées lors de la révocation."
                  : "Cliquez sur « Autoriser l'accès » pour sélectionner des zones."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {user.zones.map((z) => (
                <li key={z.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {z.code}
                      </span>
                      <span className="text-sm font-medium text-slate-900">{z.name}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {z.site} · {z.floor}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <SecurityLevelBadge level={z.securityLevel} />
                    <DoorModeBadge mode={z.doorMode} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Individual History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Historique des décisions (audit)
            </h2>
          </div>
          {logs.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500">
              Aucune décision enregistrée pour ce compte.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {logs.slice(0, 8).map((l) => (
                <li key={l.id} className="px-5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={l.severity} />
                      <span className="font-semibold text-slate-900">
                        {AUDIT_ACTION_LABELS[l.action]}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {formatDateTimeFr(l.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{l.summary}</p>
                  {l.reason && (
                    <p className="mt-0.5 text-[11px] text-slate-500">Motif : {l.reason}</p>
                  )}
                  <p className="mt-0.5 text-[11px] text-slate-400">Par {l.actorName}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Derniers passages aux lecteurs
            </h2>
          </div>
          {events.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500">
              Aucun passage enregistré pour ce badge.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {events.slice(0, 8).map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div>
                    <p className="font-medium text-slate-900">
                      <span className="font-mono text-slate-500">{ev.zoneCode}</span> ·{" "}
                      {ev.zoneName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {ev.direction === "entree" ? "Entrée" : "Sortie"}
                      {ev.denialReason ? ` · ${ev.denialReason}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        ev.result === "accorde"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                      }`}
                    >
                      {ev.result === "accorde" ? "Accordé" : "Refusé"}
                    </span>
                    <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                      {formatDateTimeFr(ev.occurredAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setConfirmDelete(false)} />
          <div className="relative z-10 w-full max-w-sm rounded-2xl border border-rose-200 bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-semibold text-slate-900">
              Supprimer définitivement cette fiche ?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              La fiche de{" "}
              <strong>
                {user.firstName} {user.lastName}
              </strong>{" "}
              sera supprimée (RGPD). Pour conserver la traçabilité d&apos;un départ, privilégiez la{" "}
              <strong>révocation</strong>.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDelete}
                className="rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      <AuthorizeUserModal
        user={authOpen ? user : null}
        onClose={() => setAuthOpen(false)}
        roles={roles}
        zones={zones}
        settings={settings}
        onAuthorized={() => void reload()}
      />
      <RevokeUserModal
        user={revokeOpen ? user : null}
        onClose={() => setRevokeOpen(false)}
        settings={settings}
        onRevoked={() => void reload()}
      />
      <EditUserModal
        user={editOpen ? user : null}
        roles={roles}
        onClose={() => setEditOpen(false)}
        onUpdated={() => void reload()}
      />
    </div>
  );
}
