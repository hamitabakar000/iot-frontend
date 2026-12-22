"use client";

import type { SecurityLevel } from "@/db/schema";
import { PERMISSION_CATALOG, SCHEDULES } from "@/lib/constants";
import type { RoleDTO } from "@/lib/types";
import { Check, Loader2, Plus, Save, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SecurityLevelBadge } from "../ui/StatusBadges";
import { useToast } from "../ui/ToastProvider";

interface RolesClientProps {
  initialRoles: RoleDTO[];
  canWrite: boolean;
}

export function RolesClient({ initialRoles, canWrite }: RolesClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [roles, setRoles] = useState<RoleDTO[]>(initialRoles);
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const [savingId, setSavingId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [defaultSchedule, setDefaultSchedule] = useState<string>(SCHEDULES[0]);
  const [maxClearance, setMaxClearance] = useState<SecurityLevel>("standard");
  const [newPerms, setNewPerms] = useState<string[]>(["zones.standard"]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  function togglePermission(roleId: string, permKey: string) {
    if (!canWrite) return;
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id !== roleId) return r;
        const exists = r.permissions.includes(permKey);
        return {
          ...r,
          permissions: exists
            ? r.permissions.filter((p) => p !== permKey)
            : [...r.permissions, permKey],
        };
      })
    );
    setDirtyIds((prev) => new Set(prev).add(roleId));
  }

  async function saveRole(role: RoleDTO) {
    setSavingId(role.id);
    try {
      const res = await fetch(`/api/roles/${role.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions: role.permissions }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ variant: "error", title: "Échec", description: payload.error });
        return;
      }
      setDirtyIds((prev) => {
        const next = new Set(prev);
        next.delete(role.id);
        return next;
      });
      notify({ variant: "success", title: "Profil enregistré", description: payload.message });
      router.refresh();
    } finally {
      setSavingId(null);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name,
          description,
          defaultSchedule,
          maxClearance,
          permissions: newPerms,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(payload.error || "Impossible de créer le profil.");
        return;
      }
      setRoles((prev) => [...prev, payload.role]);
      setCreateOpen(false);
      setCode("");
      setName("");
      setDescription("");
      setNewPerms(["zones.standard"]);
      notify({ variant: "success", title: "Profil créé", description: payload.message });
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Rôles & permissions (RBAC)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Standardisez les profils d&apos;accès, les plages horaires par défaut et la matrice des
            droits.
          </p>
        </div>
        <button
          type="button"
          disabled={!canWrite}
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-xs hover:bg-blue-800 disabled:opacity-45"
        >
          <Plus className="h-4 w-4" />
          Nouveau profil
        </button>
      </div>

      {/* Role Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {roles.map((r) => (
          <div
            key={r.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-medium text-slate-400">{r.code}</span>
                  <h2 className="text-sm font-semibold text-slate-900">{r.name}</h2>
                </div>
                <SecurityLevelBadge level={r.maxClearance} />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{r.description}</p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700 tabular-nums">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                {r.userCount} utilisateur{r.userCount > 1 ? "s" : ""}
              </span>
              <span className="truncate pl-2">{r.defaultSchedule}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Permission Matrix */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Matrice des permissions</h2>
            <p className="text-xs text-slate-500">
              Cliquez sur une case pour activer ou retirer un droit, puis enregistrez le profil
              modifié.
            </p>
          </div>
          {dirtyIds.size > 0 && (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
              {dirtyIds.size} profil(s) non enregistré(s)
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Permission
                </th>
                {roles.map((r) => (
                  <th key={r.id} className="px-3 py-3 text-center font-semibold text-slate-800">
                    <span className="block">{r.name}</span>
                    {dirtyIds.has(r.id) && (
                      <button
                        type="button"
                        disabled={savingId === r.id}
                        onClick={() => void saveRole(r)}
                        className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-blue-700 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-blue-800"
                      >
                        {savingId === r.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Save className="h-3 w-3" />
                        )}
                        Enregistrer
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_CATALOG.map((perm) => (
                <tr key={perm.key} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{perm.label}</p>
                    <p className="text-[11px] text-slate-400">{perm.group}</p>
                  </td>
                  {roles.map((r) => {
                    const active = r.permissions.includes(perm.key);
                    return (
                      <td key={r.id} className="px-3 py-3 text-center">
                        <button
                          type="button"
                          disabled={!canWrite}
                          onClick={() => togglePermission(r.id, perm.key)}
                          aria-pressed={active}
                          aria-label={`${perm.label} pour ${r.name}`}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed ${
                            active
                              ? "border-blue-700 bg-blue-700 text-white"
                              : "border-slate-300 bg-white text-transparent hover:border-slate-400"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create Role Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-950/45" onClick={() => setCreateOpen(false)} />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Créer un profil d&apos;accès</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3.5 p-5">
              {createError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                  {createError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Code *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="MAINTENANCE"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Niveau max *</label>
                  <select
                    value={maxClearance}
                    onChange={(e) => setMaxClearance(e.target.value as SecurityLevel)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="standard">Standard</option>
                    <option value="sensible">Sensible</option>
                    <option value="critique">Critique</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nom du profil *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Technicien maintenance"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Plage par défaut *</label>
                <select
                  value={defaultSchedule}
                  onChange={(e) => setDefaultSchedule(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {SCHEDULES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Description *</label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-700">Permissions *</span>
                <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  {PERMISSION_CATALOG.map((p) => (
                    <label key={p.key} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={newPerms.includes(p.key)}
                        onChange={() =>
                          setNewPerms((prev) =>
                            prev.includes(p.key)
                              ? prev.filter((k) => k !== p.key)
                              : [...prev, p.key]
                          )
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Créer le profil
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
