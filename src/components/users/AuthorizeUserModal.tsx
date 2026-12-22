"use client";

import {
  ACCOUNT_TYPE_LABELS,
  formatDateFr,
  SCHEDULES,
  toDateInputValue,
} from "@/lib/constants";
import type { RoleDTO, SettingsDTO, UserDTO, ZoneDTO } from "@/lib/types";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BadgeStatePill,
  SecurityLevelBadge,
  UserAvatar,
  UserStatusBadge,
} from "../ui/StatusBadges";
import { useToast } from "../ui/ToastProvider";

interface AuthorizeUserModalProps {
  user: UserDTO | null;
  onClose: () => void;
  roles: RoleDTO[];
  zones: ZoneDTO[];
  settings: SettingsDTO;
  onAuthorized: (user: UserDTO) => void;
}

export function AuthorizeUserModal(props: AuthorizeUserModalProps) {
  if (!props.user) return null;
  return <AuthorizeUserModalInner key={props.user.id} {...props} user={props.user} />;
}

function AuthorizeUserModalInner({
  user,
  onClose,
  roles,
  zones,
  settings,
  onAuthorized,
}: Omit<AuthorizeUserModalProps, "user"> & { user: UserDTO }) {
  const { notify } = useToast();
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [roleId, setRoleId] = useState(user.roleId);
  const [zoneIds, setZoneIds] = useState<string[]>(() => {
    const existingIds = user.zones.map((z) => z.id);
    if (existingIds.length > 0) return existingIds;
    const siteHall = zones.find(
      (z) => z.site === user.site && z.securityLevel === "standard"
    );
    return siteHall ? [siteHall.id] : [];
  });
  const [schedule, setSchedule] = useState<string>(user.schedule || SCHEDULES[0]);
  const [validFrom, setValidFrom] = useState(() =>
    user.status === "autorise"
      ? toDateInputValue(user.validFrom)
      : toDateInputValue(new Date())
  );
  const [validUntil, setValidUntil] = useState(() => {
    if (user.validUntil && new Date(user.validUntil) > new Date()) {
      return toDateInputValue(user.validUntil);
    }
    if (user.accountType !== "salarie") {
      const d = new Date();
      d.setDate(
        d.getDate() +
          (user.accountType === "visiteur"
            ? settings.defaultVisitorDays
            : settings.defaultContractorDays)
      );
      return toDateInputValue(d);
    }
    return "";
  });
  const [approvalNote, setApprovalNote] = useState("");
  const [notifyUser, setNotifyUser] = useState(settings.notifyOnAuthorize);
  const [confirmCritical, setConfirmCritical] = useState(false);
  const [issueNewBadgeIfBlocked, setIssueNewBadgeIfBlocked] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submitting, onClose]);

  const selectedZones = useMemo(
    () => zones.filter((z) => zoneIds.includes(z.id)),
    [zones, zoneIds]
  );
  const hasCritical = selectedZones.some((z) => z.securityLevel === "critique");
  const is247 = schedule.includes("24h/24");
  const selectedRole = roles.find((r) => r.id === roleId);

  if (!user) return null;

  function toggleZone(id: string) {
    setZoneIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function validateStep1(): boolean {
    if (!user) return false;
    const errs: Record<string, string> = {};
    if (!roleId) errs.roleId = "Choisissez un profil d'accès.";
    if (zoneIds.length === 0) {
      errs.zoneIds = "Sélectionnez au moins une zone d'accès à autoriser.";
    }
    if (!validFrom) errs.validFrom = "Date de début requise.";
    if (user.accountType !== "salarie" && !validUntil) {
      errs.validUntil = "Date d'expiration obligatoire pour ce type de compte.";
    }
    if (validFrom && validUntil && validUntil < validFrom) {
      errs.validUntil = "La date d'expiration ne peut pas précéder la date de début.";
    }
    if (approvalNote.trim().length < 5) {
      errs.approvalNote = "Saisissez un motif d'approbation (min. 5 caractères).";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setServerError(null);

    if (step === "form") {
      if (validateStep1()) setStep("confirm");
      return;
    }

    if (hasCritical && settings.requireCriticalDoubleCheck && !confirmCritical) {
      setFieldErrors({
        confirmCritical:
          "Veuillez confirmer avoir vérifié l'habilitation pour les zones critiques.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/users/${user.id}/authorize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roleId,
          zoneIds,
          schedule,
          validFrom,
          validUntil: validUntil || null,
          approvalNote,
          notifyUser,
          confirmCritical,
          issueNewBadgeIfBlocked,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(payload.error || "Impossible d'autoriser cet utilisateur.");
        if (payload.fieldErrors) setFieldErrors(payload.fieldErrors);
        return;
      }

      notify({
        variant: "success",
        title: "Accès autorisé",
        description: payload.message,
      });
      onAuthorized(payload.user);
      onClose();
    } catch {
      setServerError("Erreur réseau lors de l'autorisation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
        onClick={() => !submitting && onClose()}
      />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 id="auth-modal-title" className="text-base font-semibold text-slate-900">
                {step === "form"
                  ? user.status === "autorise"
                    ? "Ajuster les autorisations"
                    : "Autoriser un utilisateur"
                  : "Confirmer l'autorisation d'accès"}
              </h2>
              <p className="text-xs text-slate-500">
                Étape {step === "form" ? "1 sur 2 — Périmètre & validité" : "2 sur 2 — Validation finale"}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form id="authorize-user-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5" noValidate>
          {/* Identity banner */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar firstName={user.firstName} lastName={user.lastName} email={user.email} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {user.firstName} {user.lastName}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {ACCOUNT_TYPE_LABELS[user.accountType]} · {user.department} ·{" "}
                  <span className="font-mono">{user.badgeUid}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <UserStatusBadge status={user.status} />
              <BadgeStatePill status={user.badgeStatus} />
            </div>
          </div>

          {serverError && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{serverError}</span>
            </div>
          )}

          {step === "form" ? (
            <div className="space-y-4">
              {user.badgeStatus === "bloque" && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <label className="flex cursor-pointer items-start gap-2">
                    <input
                      type="checkbox"
                      checked={issueNewBadgeIfBlocked}
                      onChange={(e) => setIssueNewBadgeIfBlocked(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-amber-300 text-amber-700"
                    />
                    <span>
                      Le badge actuel (<span className="font-mono">{user.badgeUid}</span>) est{" "}
                      <strong>bloqué</strong>. Émettre automatiquement un nouveau numéro de badge
                      sécurisé lors de la ré-autorisation (recommandé).
                    </span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="az-role" className="mb-1 block text-xs font-medium text-slate-700">
                    Profil / Rôle attribué <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="az-role"
                    value={roleId}
                    onChange={(e) => {
                      setRoleId(e.target.value);
                      const found = roles.find((r) => r.id === e.target.value);
                      if (found) setSchedule(found.defaultSchedule);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="az-sched" className="mb-1 block text-xs font-medium text-slate-700">
                    Plage horaire <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="az-sched"
                    value={schedule}
                    onChange={(e) => setSchedule(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                  >
                    {SCHEDULES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">
                    Zones & points d&apos;accès autorisés <span className="text-rose-600">*</span>
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {zoneIds.length} sélectionnée(s)
                  </span>
                </div>
                <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2.5">
                  {zones.map((z) => {
                    const checked = zoneIds.includes(z.id);
                    return (
                      <label
                        key={z.id}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          checked
                            ? "border-emerald-300 bg-emerald-50/60 text-slate-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleZone(z.id)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                          />
                          <span className="font-mono text-[11px] text-slate-500">{z.code}</span>
                          <span className="truncate font-medium">{z.name}</span>
                          <span className="hidden text-[11px] text-slate-400 sm:inline">
                            · {z.site.split(" ")[0]}
                          </span>
                        </span>
                        <SecurityLevelBadge level={z.securityLevel} />
                      </label>
                    );
                  })}
                </div>
                {fieldErrors.zoneIds && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.zoneIds}</p>
                )}
              </div>

              {(hasCritical || is247) && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    <strong>Accès sensible :</strong> vous accordez{" "}
                    {hasCritical && is247
                      ? "une zone Critique et un accès 24h/24 – 7j/7"
                      : hasCritical
                        ? "au moins une zone de niveau Critique"
                        : "un accès permanent 24h/24 – 7j/7"}
                    . Cette décision sera signalée en vigilance dans le journal d&apos;audit.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="az-from" className="mb-1 block text-xs font-medium text-slate-700">
                    Date de début <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="az-from"
                    type="date"
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="az-until" className="mb-1 block text-xs font-medium text-slate-700">
                    Date d&apos;expiration{" "}
                    {user.accountType !== "salarie" ? (
                      <span className="text-rose-600">*</span>
                    ) : (
                      <span className="text-slate-400">(optionnel)</span>
                    )}
                  </label>
                  <input
                    id="az-until"
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none ${
                      fieldErrors.validUntil
                        ? "border-rose-400 focus:ring-rose-500/20"
                        : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
                    }`}
                  />
                  {fieldErrors.validUntil && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.validUntil}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="az-note" className="mb-1 block text-xs font-medium text-slate-700">
                  Motif / commentaire d&apos;approbation <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="az-note"
                  rows={2}
                  value={approvalNote}
                  onChange={(e) => setApprovalNote(e.target.value)}
                  placeholder="Ex. Validation manager reçue, dossier d'intégration complet."
                  className={`w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none ${
                    fieldErrors.approvalNote
                      ? "border-rose-400 focus:ring-rose-500/20"
                      : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
                  }`}
                />
                {fieldErrors.approvalNote && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.approvalNote}</p>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={notifyUser}
                  onChange={(e) => setNotifyUser(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                Notifier l&apos;utilisateur par e-mail de l&apos;activation de ses accès
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
                Dès confirmation, le badge de{" "}
                <strong>
                  {user.firstName} {user.lastName}
                </strong>{" "}
                passera à l&apos;état <strong>Actif</strong> sur les lecteurs sélectionnés et la
                décision sera enregistrée dans le journal d&apos;audit.
              </div>

              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs">
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Profil attribué</dt>
                  <dd className="font-semibold text-slate-900">{selectedRole?.name}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Plage horaire</dt>
                  <dd className="text-slate-900">{schedule}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Période de validité</dt>
                  <dd className="text-slate-900 tabular-nums">
                    Du {formatDateFr(validFrom)}{" "}
                    {validUntil ? `au ${formatDateFr(validUntil)}` : "· Permanent"}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Badge</dt>
                  <dd className="font-mono text-slate-900">
                    {user.badgeStatus === "bloque" && issueNewBadgeIfBlocked
                      ? "Nouvel UID généré automatiquement"
                      : `${user.badgeUid} → Actif`}
                  </dd>
                </div>
                <div className="px-4 py-2.5">
                  <dt className="mb-1.5 text-slate-500">
                    Zones activées ({selectedZones.length})
                  </dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {selectedZones.map((z) => (
                      <span
                        key={z.id}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-800"
                      >
                        <span className="font-mono text-slate-500">{z.code}</span>
                        {z.name}
                        <SecurityLevelBadge level={z.securityLevel} />
                      </span>
                    ))}
                  </dd>
                </div>
                <div className="px-4 py-2.5">
                  <dt className="text-slate-500">Motif tracé</dt>
                  <dd className="mt-0.5 text-slate-800">{approvalNote}</dd>
                </div>
              </dl>

              {hasCritical && settings.requireCriticalDoubleCheck && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs font-medium text-rose-900">
                    <input
                      type="checkbox"
                      checked={confirmCritical}
                      onChange={(e) => {
                        setConfirmCritical(e.target.checked);
                        setFieldErrors({});
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-rose-300 text-rose-600 focus:ring-rose-600"
                    />
                    <span>
                      Je confirme avoir vérifié l&apos;habilitation de sécurité de cet utilisateur
                      pour les zones de niveau <strong>Critique</strong>.
                    </span>
                  </label>
                  {fieldErrors.confirmCritical && (
                    <p className="mt-1.5 pl-6 text-xs text-rose-700">
                      {fieldErrors.confirmCritical}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          {step === "confirm" ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setStep("form")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Retour
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Annuler
            </button>
          )}
          <button
            type="submit"
            form="authorize-user-form"
            disabled={
              submitting ||
              (step === "confirm" &&
                hasCritical &&
                settings.requireCriticalDoubleCheck &&
                !confirmCritical)
            }
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {step === "form" ? "Vérifier l'autorisation" : "Confirmer l'autorisation"}
          </button>
        </div>
      </div>
    </div>
  );
}
