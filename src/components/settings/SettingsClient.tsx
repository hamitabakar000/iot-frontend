"use client";

import { ADMIN_ROLE_LABELS, formatDateTimeFr } from "@/lib/constants";
import type { AdminAccountDTO, SettingsDTO } from "@/lib/types";
import { CheckCircle2, Loader2, Lock, Save, Shield } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "../ui/ToastProvider";

interface SettingsClientProps {
  initialSettings: SettingsDTO;
  operators: AdminAccountDTO[];
  isSuperAdmin: boolean;
}

export function SettingsClient({
  initialSettings,
  operators,
  isSuperAdmin,
}: SettingsClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [form, setForm] = useState<SettingsDTO>(initialSettings);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: form.organizationName,
          requireCriticalDoubleCheck: form.requireCriticalDoubleCheck,
          requireRevokeKeyword: form.requireRevokeKeyword,
          defaultVisitorDays: Number(form.defaultVisitorDays),
          defaultContractorDays: Number(form.defaultContractorDays),
          maxFailedAttempts: Number(form.maxFailedAttempts),
          auditRetentionMonths: Number(form.auditRetentionMonths),
          securityAlertEmail: form.securityAlertEmail,
          notifyOnCreate: form.notifyOnCreate,
          notifyOnAuthorize: form.notifyOnAuthorize,
          notifyOnRevoke: form.notifyOnRevoke,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ variant: "error", title: "Modification refusée", description: payload.error });
        return;
      }
      setForm(payload.settings);
      notify({
        variant: "success",
        title: "Paramètres enregistrés",
        description: payload.message,
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Paramètres & politiques de sécurité
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configurez les garde-fous des flux d&apos;autorisation et de révocation, les durées par
          défaut et les alertes.
        </p>
      </div>

      {!isSuperAdmin && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
          <Lock className="h-4 w-4 text-slate-500" />
          La modification des politiques globales est réservée au rôle{" "}
          <strong>Super-administrateur</strong>.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Governance & confirmations */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Organisation & confirmations
              </h2>
            </div>

            <div>
              <label htmlFor="st-org" className="mb-1 block text-xs font-medium text-slate-700">
                Nom de l&apos;organisation
              </label>
              <input
                id="st-org"
                type="text"
                disabled={!isSuperAdmin}
                value={form.organizationName}
                onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label htmlFor="st-email" className="mb-1 block text-xs font-medium text-slate-700">
                E-mail d&apos;alerte sûreté
              </label>
              <input
                id="st-email"
                type="email"
                disabled={!isSuperAdmin}
                value={form.securityAlertEmail}
                onChange={(e) => setForm({ ...form, securityAlertEmail: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-3">
              <label className="flex cursor-pointer items-start justify-between gap-4 text-xs">
                <span>
                  <strong className="block text-slate-900">
                    Double confirmation pour zones critiques
                  </strong>
                  <span className="text-slate-500">
                    Exige une case d&apos;attestation d&apos;habilitation avant d&apos;autoriser une
                    zone Critique.
                  </span>
                </span>
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin}
                  checked={form.requireCriticalDoubleCheck}
                  onChange={(e) =>
                    setForm({ ...form, requireCriticalDoubleCheck: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-4 text-xs">
                <span>
                  <strong className="block text-slate-900">
                    Mot-clé obligatoire à la révocation
                  </strong>
                  <span className="text-slate-500">
                    Impose la saisie de REVOQUER ou SUSPENDRE pour valider l&apos;action.
                  </span>
                </span>
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin}
                  checked={form.requireRevokeKeyword}
                  onChange={(e) => setForm({ ...form, requireRevokeKeyword: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
              </label>
            </div>
          </section>

          {/* Durations & Notifications */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-slate-900">
              Durées par défaut, seuils & notifications
            </h2>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="st-vis" className="mb-1 block text-xs font-medium text-slate-700">
                  Visiteur (jours)
                </label>
                <input
                  id="st-vis"
                  type="number"
                  min={1}
                  max={30}
                  disabled={!isSuperAdmin}
                  value={form.defaultVisitorDays}
                  onChange={(e) =>
                    setForm({ ...form, defaultVisitorDays: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="st-con" className="mb-1 block text-xs font-medium text-slate-700">
                  Prestataire (jours)
                </label>
                <input
                  id="st-con"
                  type="number"
                  min={7}
                  max={365}
                  disabled={!isSuperAdmin}
                  value={form.defaultContractorDays}
                  onChange={(e) =>
                    setForm({ ...form, defaultContractorDays: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="st-fail" className="mb-1 block text-xs font-medium text-slate-700">
                  Seuil refus consécutifs
                </label>
                <input
                  id="st-fail"
                  type="number"
                  min={1}
                  max={10}
                  disabled={!isSuperAdmin}
                  value={form.maxFailedAttempts}
                  onChange={(e) =>
                    setForm({ ...form, maxFailedAttempts: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="st-ret" className="mb-1 block text-xs font-medium text-slate-700">
                  Rétention audit (mois)
                </label>
                <input
                  id="st-ret"
                  type="number"
                  min={3}
                  max={60}
                  disabled={!isSuperAdmin}
                  value={form.auditRetentionMonths}
                  onChange={(e) =>
                    setForm({ ...form, auditRetentionMonths: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">Notifications cochées par défaut</p>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin}
                  checked={form.notifyOnCreate}
                  onChange={(e) => setForm({ ...form, notifyOnCreate: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                À la création d&apos;un utilisateur (invitation)
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin}
                  checked={form.notifyOnAuthorize}
                  onChange={(e) => setForm({ ...form, notifyOnAuthorize: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                À l&apos;autorisation d&apos;un accès
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin}
                  checked={form.notifyOnRevoke}
                  onChange={(e) => setForm({ ...form, notifyOnRevoke: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                À la révocation (responsable et titulaire)
              </label>
            </div>
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
          <p className="text-xs text-slate-500">
            Dernière mise à jour par <strong className="text-slate-700">{form.updatedBy}</strong>{" "}
            le {formatDateTimeFr(form.updatedAt)}
          </p>
          <button
            type="submit"
            disabled={!isSuperAdmin || saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Enregistrer les politiques
          </button>
        </div>
      </form>

      {/* Console Operators */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Comptes opérateurs de la console
            </h2>
            <p className="text-xs text-slate-500">
              Administrateurs autorisés à se connecter à Sentinelle (distincts des porteurs de
              badge).
            </p>
          </div>
          <Link
            href="/connexion"
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Tester un rôle →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-5 py-3">Opérateur</th>
                <th className="px-5 py-3">Fonction</th>
                <th className="px-5 py-3">Rôle console</th>
                <th className="px-5 py-3">MFA</th>
                <th className="px-5 py-3">Dernière connexion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {operators.map((op) => (
                <tr key={op.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900">{op.fullName}</p>
                    <p className="text-[11px] text-slate-500">{op.email}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{op.title}</td>
                  <td className="px-5 py-3">
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800">
                      {ADMIN_ROLE_LABELS[op.role]}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {op.mfaEnabled ? "Activé" : "Désactivé"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-500 tabular-nums">
                    {formatDateTimeFr(op.lastLoginAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
