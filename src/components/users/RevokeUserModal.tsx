"use client";

import {
  normalizeConfirmKeyword,
  REVOCATION_REASONS,
  toDateInputValue,
} from "@/lib/constants";
import type { SettingsDTO, UserDTO } from "@/lib/types";
import { AlertTriangle, Loader2, ShieldAlert, ShieldOff, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { UserAvatar, UserStatusBadge } from "../ui/StatusBadges";
import { useToast } from "../ui/ToastProvider";

interface RevokeUserModalProps {
  user: UserDTO | null;
  initialMode?: "revoque" | "suspendu";
  onClose: () => void;
  settings: SettingsDTO;
  onRevoked: (user: UserDTO) => void;
}

function nextWeekIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return toDateInputValue(d);
}

export function RevokeUserModal(props: RevokeUserModalProps) {
  if (!props.user) return null;
  return (
    <RevokeUserModalInner
      key={`${props.user.id}-${props.initialMode ?? "revoque"}`}
      {...props}
      user={props.user}
    />
  );
}

function RevokeUserModalInner({
  user,
  initialMode = "revoque",
  onClose,
  settings,
  onRevoked,
}: Omit<RevokeUserModalProps, "user"> & { user: UserDTO }) {
  const { notify } = useToast();
  const [mode, setMode] = useState<"revoque" | "suspendu">(initialMode);
  const [effect, setEffect] = useState<"immediat" | "programme">("immediat");
  const [scheduledAt, setScheduledAt] = useState(nextWeekIso);
  const [suspendUntil, setSuspendUntil] = useState(nextWeekIso);
  const [reason, setReason] = useState<string>("");
  const [details, setDetails] = useState("");
  const [blockBadge, setBlockBadge] = useState(initialMode === "revoque");
  const [revokeSessions, setRevokeSessions] = useState(true);
  const [notifyParties, setNotifyParties] = useState(settings.notifyOnRevoke);
  const [confirmationText, setConfirmationText] = useState("");
  const [acknowledgeImpact, setAcknowledgeImpact] = useState(false);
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

  if (!user) return null;

  const expectedKeyword = mode === "suspendu" ? "SUSPENDRE" : "REVOQUER";
  const keywordOk =
    !settings.requireRevokeKeyword ||
    normalizeConfirmKeyword(confirmationText) === expectedKeyword;
  const canSubmit =
    Boolean(reason) &&
    details.trim().length >= 8 &&
    acknowledgeImpact &&
    keywordOk &&
    (effect !== "programme" || Boolean(scheduledAt)) &&
    (mode !== "suspendu" || Boolean(suspendUntil));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setServerError(null);

    const errs: Record<string, string> = {};
    if (!reason) errs.reason = "Sélectionnez un motif obligatoire.";
    if (details.trim().length < 8) {
      errs.details = "Précisez la justification (au moins 8 caractères).";
    }
    if (!acknowledgeImpact) {
      errs.acknowledgeImpact = "Veuillez confirmer avoir pris connaissance de l'impact.";
    }
    if (!keywordOk) {
      errs.confirmationText = `Saisissez exactement ${expectedKeyword}.`;
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/users/${user.id}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          effect,
          scheduledAt: effect === "programme" ? scheduledAt : null,
          suspendUntil: mode === "suspendu" ? suspendUntil : null,
          reason,
          details,
          blockBadge,
          revokeSessions,
          notifyParties,
          confirmationText,
          acknowledgeImpact,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(payload.error || "Impossible d'appliquer la révocation.");
        if (payload.fieldErrors) setFieldErrors(payload.fieldErrors);
        return;
      }

      notify({
        variant: mode === "suspendu" || effect === "programme" ? "warning" : "success",
        title:
          effect === "programme"
            ? "Mesure programmée"
            : mode === "suspendu"
              ? "Utilisateur suspendu"
              : "Accès révoqué",
        description: payload.message,
      });
      onRevoked(payload.user);
      onClose();
    } catch {
      setServerError("Erreur réseau lors de la révocation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="revoke-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={() => !submitting && onClose()}
      />
      <div className="relative z-10 flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-rose-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-rose-100 bg-rose-50/60 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-100 text-rose-700 ring-1 ring-rose-200">
              <ShieldOff className="h-5 w-5" />
            </span>
            <div>
              <h2 id="revoke-modal-title" className="text-base font-semibold text-slate-900">
                {mode === "suspendu"
                  ? "Suspendre temporairement l'accès"
                  : "Révoquer l'accès d'un utilisateur"}
              </h2>
              <p className="text-xs text-rose-800">
                Action sensible — journalisée de façon immuable dans l&apos;audit.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/80 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form id="revoke-user-form" onSubmit={handleSubmit} className="flex-1 space-y-3 overflow-y-auto px-6 py-4" noValidate>
          {/* User summary */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar firstName={user.firstName} lastName={user.lastName} email={user.email} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {user.firstName} {user.lastName}
                </p>
                <p className="truncate text-xs text-slate-500">
                  <span className="font-mono">{user.badgeUid}</span> · {user.zones.length} zone(s)
                  active(s)
                </p>
              </div>
            </div>
            <UserStatusBadge status={user.status} />
          </div>

          {/* Warning Banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="leading-relaxed">
              {mode === "revoque" ? (
                <>
                  <strong>Conséquences :</strong> le badge sera refusé sur tous les lecteurs
                  {user.zones.length > 1 ? (
                    <>
                      {" "}
                      et les <strong>{user.zones.length} autorisations de zone</strong> seront
                      retirées.
                    </>
                  ) : user.zones.length === 1 ? (
                    <>
                      {" "}
                      et <strong>l&apos;autorisation de zone active</strong> sera retirée.
                    </>
                  ) : (
                    "."
                  )}{" "}
                  Une ré-autorisation complète sera nécessaire pour rétablir l&apos;accès.
                </>
              ) : (
                <>
                  <strong>Suspension réversible :</strong> le badge est désactivé temporairement
                  mais les {user.zones.length} zone(s) restent mémorisées pour une reprise
                  ultérieure.
                </>
              )}
            </div>
          </div>

          {serverError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-100/70 p-3 text-xs text-rose-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Mode & Effect */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMode("revoque");
                setBlockBadge(true);
                setConfirmationText("");
              }}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                mode === "revoque"
                  ? "border-rose-600 bg-rose-50 font-semibold text-rose-900"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              Révocation définitive
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("suspendu");
                setBlockBadge(false);
                setConfirmationText("");
              }}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                mode === "suspendu"
                  ? "border-amber-600 bg-amber-50 font-semibold text-amber-900"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              Suspension temporaire
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="rv-effect" className="mb-1 block text-xs font-medium text-slate-700">
                Prise d&apos;effet <span className="text-rose-600">*</span>
              </label>
              <select
                id="rv-effect"
                value={effect}
                onChange={(e) => setEffect(e.target.value as "immediat" | "programme")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none"
              >
                <option value="immediat">Immédiate (dès validation)</option>
                <option value="programme">Programmée à une date</option>
              </select>
            </div>
            {effect === "programme" ? (
              <div>
                <label htmlFor="rv-sched" className="mb-1 block text-xs font-medium text-slate-700">
                  Date programmée <span className="text-rose-600">*</span>
                </label>
                <input
                  id="rv-sched"
                  type="date"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ) : mode === "suspendu" ? (
              <div>
                <label htmlFor="rv-until" className="mb-1 block text-xs font-medium text-slate-700">
                  Reprise estimée <span className="text-rose-600">*</span>
                </label>
                <input
                  id="rv-until"
                  type="date"
                  value={suspendUntil}
                  onChange={(e) => setSuspendUntil(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ) : (
              <div className="flex items-end">
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  Effet instantané sur tous les lecteurs connectés.
                </p>
              </div>
            )}
          </div>

          {effect === "programme" && mode === "suspendu" && (
            <div>
              <label htmlFor="rv-until-2" className="mb-1 block text-xs font-medium text-slate-700">
                Reprise estimée <span className="text-rose-600">*</span>
              </label>
              <input
                id="rv-until-2"
                type="date"
                value={suspendUntil}
                onChange={(e) => setSuspendUntil(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {/* Reason */}
          <div>
            <label htmlFor="rv-reason" className="mb-1 block text-xs font-medium text-slate-700">
              Motif obligatoire <span className="text-rose-600">*</span>
            </label>
            <select
              id="rv-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (e.target.value === "Incident de sécurité") {
                  setNotifyParties(false);
                }
              }}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-sm focus:ring-2 focus:outline-none ${
                fieldErrors.reason
                  ? "border-rose-400 focus:ring-rose-500/20"
                  : "border-slate-300 focus:border-rose-500 focus:ring-rose-500/20"
              }`}
            >
              <option value="">— Sélectionner un motif —</option>
              {REVOCATION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {fieldErrors.reason && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.reason}</p>
            )}
          </div>

          {/* Details */}
          <div>
            <label htmlFor="rv-details" className="mb-1 block text-xs font-medium text-slate-700">
              Justification détaillée (audit) <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="rv-details"
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Ex. Fin de mission confirmée par le responsable, référence ticket #RH-2026-309."
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none ${
                fieldErrors.details
                  ? "border-rose-400 focus:ring-rose-500/20"
                  : "border-slate-300 focus:border-rose-500 focus:ring-rose-500/20"
              }`}
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span className={fieldErrors.details ? "text-rose-600" : ""}>
                {fieldErrors.details || "Minimum 8 caractères"}
              </span>
              <span className="tabular-nums">{details.trim().length}/600</span>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={blockBadge}
                onChange={(e) => setBlockBadge(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-600"
              />
              Bloquer le badge physique <span className="font-mono text-slate-500">{user.badgeUid}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={revokeSessions}
                onChange={(e) => setRevokeSessions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-600"
              />
              Révoquer les sessions distantes / VPN associées
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={notifyParties}
                onChange={(e) => setNotifyParties(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-600"
              />
              Notifier le responsable hiérarchique et l&apos;utilisateur
            </label>
          </div>

          {/* Reinforced confirmation */}
          <div className="space-y-3 border-t border-slate-200 pt-3">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs font-medium text-slate-800">
              <input
                type="checkbox"
                checked={acknowledgeImpact}
                onChange={(e) => setAcknowledgeImpact(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-600"
              />
              <span>
                Je comprends que cette mesure bloquera l&apos;accès de{" "}
                <strong>
                  {user.firstName} {user.lastName}
                </strong>{" "}
                et sera inscrite au journal d&apos;audit.
              </span>
            </label>

            {settings.requireRevokeKeyword && (
              <div>
                <label htmlFor="rv-confirm" className="mb-1 block text-xs font-medium text-slate-700">
                  Pour confirmer, saisissez{" "}
                  <code className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-rose-800">
                    {expectedKeyword}
                  </code>{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="rv-confirm"
                  type="text"
                  autoComplete="off"
                  value={confirmationText}
                  onChange={(e) => setConfirmationText(e.target.value)}
                  placeholder={expectedKeyword}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-rose-600 focus:ring-2 focus:ring-rose-600/20 focus:outline-none"
                />
                {fieldErrors.confirmationText && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.confirmationText}</p>
                )}
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Annuler
          </button>
          <button
            type="submit"
            form="revoke-user-form"
            disabled={submitting || !canSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldOff className="h-4 w-4" />
            )}
            {mode === "suspendu" ? "Confirmer la suspension" : "Confirmer la révocation"}
          </button>
        </div>
      </div>
    </div>
  );
}
