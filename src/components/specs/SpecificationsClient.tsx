"use client";

import {
  ACTION_SPECS,
  buildSpecificationsMarkdown,
  PAGE_SPECS,
  TRANSITION_SPECS,
} from "@/lib/specifications";
import type { RoleDTO, SettingsDTO, UserDTO, ZoneDTO } from "@/lib/types";
import { ArrowUpRight, Check, Copy, Download, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "../ui/ToastProvider";
import { AddUserDrawer } from "../users/AddUserDrawer";
import { AuthorizeUserModal } from "../users/AuthorizeUserModal";
import { RevokeUserModal } from "../users/RevokeUserModal";

interface SpecificationsClientProps {
  samplePendingUser: UserDTO | null;
  sampleAuthorizedUser: UserDTO | null;
  sampleAnyUserId: string | null;
  roles: RoleDTO[];
  zones: ZoneDTO[];
  settings: SettingsDTO;
  canWrite: boolean;
}

export function SpecificationsClient({
  samplePendingUser,
  sampleAuthorizedUser,
  sampleAnyUserId,
  roles,
  zones,
  settings,
  canWrite,
}: SpecificationsClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [authTarget, setAuthTarget] = useState<UserDTO | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<UserDTO | null>(null);

  async function handleCopyMarkdown() {
    const md = buildSpecificationsMarkdown();
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      notify({
        variant: "success",
        title: "Tableaux copiés",
        description: "Les spécifications Markdown sont dans votre presse-papiers.",
      });
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      notify({
        variant: "warning",
        title: "Copie indisponible",
        description: "Utilisez le bouton Télécharger (.md) pour récupérer les tableaux.",
      });
    }
  }

  function handleDownloadMarkdown() {
    const md = buildSpecificationsMarkdown();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "specifications-controle-acces-sentinelle.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  function triggerActionDemo(id: "ajouter" | "autoriser" | "revoquer") {
    if (!canWrite) {
      notify({
        variant: "warning",
        title: "Mode lecture seule",
        description: "Connectez-vous en tant qu'administrateur pour tester ce flux.",
      });
      return;
    }
    if (id === "ajouter") {
      setAddOpen(true);
    } else if (id === "autoriser") {
      const target = samplePendingUser ?? sampleAuthorizedUser;
      if (target) setAuthTarget(target);
    } else {
      const target = sampleAuthorizedUser ?? samplePendingUser;
      if (target) setRevokeTarget(target);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Spécifications fonctionnelles & UX
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Référentiel complet en tableaux pour <strong>Sentinelle</strong> (contrôle d&apos;accès
            multi-sites & badges RFID/NFC). Chaque page et chaque flux ci-dessous est actif dans
            l&apos;application.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shadow-2xs hover:bg-slate-50"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 text-slate-500" />}
            {copied ? "Copié" : "Copier en Markdown"}
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-xs hover:bg-blue-800"
          >
            <Download className="h-4 w-4" />
            Télécharger (.md)
          </button>
        </div>
      </div>

      {/* Table 1: Pages */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            1. Liste des pages nécessaires de l&apos;interface d&apos;administration
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {PAGE_SPECS.length} écrans couvrant l&apos;authentification, le pilotage, le cycle de
            vie des accès, la sûreté des zones et la conformité.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="w-48 px-4 py-3">Page & route</th>
                <th className="w-60 px-4 py-3">Rôle</th>
                <th className="px-4 py-3">Éléments affichés</th>
                <th className="w-48 px-4 py-3">Actions & accès</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {PAGE_SPECS.map((p) => {
                const resolvedHref =
                  p.route === "/utilisateurs/[id]"
                    ? sampleAnyUserId
                      ? `/utilisateurs/${sampleAnyUserId}`
                      : "/utilisateurs"
                    : p.route;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <code className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                        {p.route}
                      </code>
                      <div className="mt-2">
                        <Link
                          href={resolvedHref}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                        >
                          Ouvrir la page
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-slate-700">{p.role}</td>
                    <td className="px-4 py-3.5">
                      <ul className="list-disc space-y-1 pl-4 leading-relaxed text-slate-600">
                        {p.elements.map((el) => (
                          <li key={el}>{el}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed">
                      <p className="text-slate-700">{p.primaryActions}</p>
                      <p className="mt-2 text-[11px] text-slate-500">
                        <strong className="text-slate-600">Accès :</strong> {p.requiredAccess}
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Table 2: Actions */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            2. Détail des actions : ajouter, autoriser et révoquer un utilisateur
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Champs de formulaire, règles de validation, mécanismes de confirmation, messages
            utilisateurs et effets système.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="w-48 px-4 py-3">Action</th>
                <th className="w-80 px-4 py-3">Champs du formulaire</th>
                <th className="w-60 px-4 py-3">Confirmation</th>
                <th className="w-72 px-4 py-3">Messages (succès / alerte / erreur)</th>
                <th className="w-56 px-4 py-3">Effet système & audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 align-top">
              {ACTION_SPECS.map((a) => {
                const tone =
                  a.id === "ajouter"
                    ? "bg-blue-700 hover:bg-blue-800 text-white"
                    : a.id === "autoriser"
                      ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                      : "bg-rose-700 hover:bg-rose-800 text-white";
                return (
                  <tr key={a.id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-4">
                      <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                      <p className="mt-1 font-mono text-[10px] text-slate-500">{a.badge}</p>
                      <p className="mt-2 leading-relaxed text-slate-600">{a.trigger}</p>
                      <button
                        type="button"
                        onClick={() => triggerActionDemo(a.id)}
                        className={`mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold shadow-2xs ${tone}`}
                      >
                        <Play className="h-3 w-3" />
                        Tester le flux
                      </button>
                    </td>
                    <td className="px-4 py-4">
                      <ul className="space-y-1.5">
                        {a.fields.map((f) => (
                          <li key={f.label} className="leading-snug text-slate-700">
                            <span className="font-semibold text-slate-900">{f.label}</span>{" "}
                            <span className="text-[11px] text-slate-500">
                              ({f.type} · {f.required})
                            </span>
                            <span className="block text-[11px] text-slate-500">{f.rule}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-4 py-4">
                      <ul className="list-disc space-y-2 pl-4 leading-relaxed text-slate-700">
                        {a.confirmation.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="space-y-2.5 px-4 py-4 leading-relaxed">
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2 text-[11px] text-emerald-950">
                        <strong className="block text-emerald-800">Succès</strong>
                        {a.messages.success}
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2 text-[11px] text-amber-950">
                        <strong className="block text-amber-800">Avertissement</strong>
                        {a.messages.warning}
                      </div>
                      <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2 text-[11px] text-rose-950">
                        <strong className="block text-rose-800">Erreur</strong>
                        {a.messages.error}
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-700">
                        <strong className="block text-slate-800">Notification</strong>
                        {a.messages.notification}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <ul className="list-disc space-y-1.5 pl-4 leading-relaxed text-slate-600">
                        {a.systemImpact.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Table 3: Status Transitions */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            3. Matrice des statuts et transitions d&apos;un utilisateur
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-4 py-3">Statut initial</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Statut final</th>
                <th className="px-4 py-3">État du badge</th>
                <th className="px-4 py-3">Condition / garde-fou</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {TRANSITION_SPECS.map((t) => (
                <tr key={`${t.from}-${t.action}`} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-slate-700">{t.from}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{t.action}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{t.to}</td>
                  <td className="px-4 py-3 text-slate-600">{t.badgeState}</td>
                  <td className="px-4 py-3 text-slate-600">{t.condition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live Test Modals */}
      <AddUserDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        roles={roles}
        zones={zones}
        settings={settings}
        onCreated={() => router.refresh()}
      />
      <AuthorizeUserModal
        user={authTarget}
        onClose={() => setAuthTarget(null)}
        roles={roles}
        zones={zones}
        settings={settings}
        onAuthorized={() => router.refresh()}
      />
      <RevokeUserModal
        user={revokeTarget}
        onClose={() => setRevokeTarget(null)}
        settings={settings}
        onRevoked={() => router.refresh()}
      />
    </div>
  );
}
