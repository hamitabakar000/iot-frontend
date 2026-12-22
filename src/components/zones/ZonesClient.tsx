"use client";

import type { DoorMode, SecurityLevel } from "@/db/schema";
import { DOOR_MODE_META, SITES, USER_STATUS_META } from "@/lib/constants";
import type { UserDTO, ZoneDTO } from "@/lib/types";
import {
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  Radio,
  Unlock,
  Users,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { DoorModeBadge, SecurityLevelBadge } from "../ui/StatusBadges";
import { useToast } from "../ui/ToastProvider";

interface ZonesClientProps {
  initialZones: ZoneDTO[];
  users: UserDTO[];
  canWrite: boolean;
}

export function ZonesClient({ initialZones, users, canWrite }: ZonesClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [zones, setZones] = useState<ZoneDTO[]>(initialZones);
  const [siteFilter, setSiteFilter] = useState<string>("all");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [lockConfirm, setLockConfirm] = useState<ZoneDTO | null>(null);

  // Create zone modal
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [site, setSite] = useState<string>(SITES[0]);
  const [floor, setFloor] = useState("Étage 1");
  const [securityLevel, setSecurityLevel] = useState<SecurityLevel>("standard");
  const [readerType, setReaderType] = useState("Lecteur NFC mural");
  const [capacity, setCapacity] = useState("40");
  const [description, setDescription] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Badge simulator
  const [simUserId, setSimUserId] = useState<string>(users[0]?.id ?? "");
  const [simZoneId, setSimZoneId] = useState<string>(initialZones[0]?.id ?? "");
  const [simDirection, setSimDirection] = useState<"entree" | "sortie">("entree");
  const [simBusy, setSimBusy] = useState(false);
  const [simResult, setSimResult] = useState<{
    granted: boolean;
    message: string;
    time: string;
  } | null>(null);

  async function reloadZones() {
    const res = await fetch("/api/zones", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { zones: ZoneDTO[] };
      setZones(json.zones);
    }
    router.refresh();
  }

  const filteredZones = useMemo(
    () =>
      zones.filter((z) => {
        if (siteFilter !== "all" && z.site !== siteFilter) return false;
        if (levelFilter !== "all" && z.securityLevel !== levelFilter) return false;
        return true;
      }),
    [zones, siteFilter, levelFilter]
  );

  const siteCards = useMemo(() => {
    const paris = zones.filter((z) => z.site === "Paris — Opéra");
    const lyon = zones.filter((z) => z.site === "Lyon — Part-Dieu");
    const critical = zones.filter((z) => z.securityLevel === "critique");
    return [
      {
        key: "Paris — Opéra",
        title: "Paris — Opéra",
        subtitle: "Siège social · 9e arr.",
        image: "/images/campus-opera.jpg",
        count: `${paris.length} zones`,
        occ: `${paris.reduce((a, b) => a + b.currentOccupancy, 0)} présents`,
        onClick: () => {
          setSiteFilter("Paris — Opéra");
          setLevelFilter("all");
        },
      },
      {
        key: "Lyon — Part-Dieu",
        title: "Lyon — Part-Dieu",
        subtitle: "Campus R&D · 3e arr.",
        image: "/images/campus-lyon.jpg",
        count: `${lyon.length} zones`,
        occ: `${lyon.reduce((a, b) => a + b.currentOccupancy, 0)} présents`,
        onClick: () => {
          setSiteFilter("Lyon — Part-Dieu");
          setLevelFilter("all");
        },
      },
      {
        key: "critique",
        title: "Zones critiques",
        subtitle: "Salles serveurs & coffres",
        image: "/images/zone-datacenter.jpg",
        count: `${critical.length} zones`,
        occ: "Biométrie + NFC",
        onClick: () => {
          setSiteFilter("all");
          setLevelFilter("critique");
        },
      },
    ];
  }, [zones]);

  async function changeDoorMode(zone: ZoneDTO, nextMode: DoorMode) {
    setUpdatingId(zone.id);
    try {
      const res = await fetch(`/api/zones/${zone.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doorMode: nextMode,
          reason:
            nextMode === "verrouille"
              ? "Verrouillage manuel depuis la console"
              : `Passage en mode ${DOOR_MODE_META[nextMode].label}`,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ variant: "error", title: "Action refusée", description: payload.error });
        return;
      }
      notify({
        variant: nextMode === "verrouille" ? "warning" : "success",
        title: "Mode de porte mis à jour",
        description: payload.message,
      });
      await reloadZones();
    } finally {
      setUpdatingId(null);
      setLockConfirm(null);
    }
  }

  async function handleCreateZone(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/zones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name,
          site,
          floor,
          securityLevel,
          readerType,
          capacity: Number(capacity),
          description,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(payload.error || "Impossible de créer la zone.");
        return;
      }
      notify({ variant: "success", title: "Zone créée", description: payload.message });
      setCreateOpen(false);
      setCode("");
      setName("");
      setDescription("");
      await reloadZones();
    } finally {
      setCreating(false);
    }
  }

  async function handleSimulate(e: FormEvent) {
    e.preventDefault();
    if (!simUserId || !simZoneId) return;
    setSimBusy(true);
    try {
      const res = await fetch("/api/access-events/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: simUserId,
          zoneId: simZoneId,
          direction: simDirection,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ variant: "error", title: "Simulation refusée", description: payload.error });
        return;
      }
      setSimResult({
        granted: Boolean(payload.granted),
        message: payload.message,
        time: new Intl.DateTimeFormat("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).format(new Date()),
      });
      await reloadZones();
    } finally {
      setSimBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Zones & points d&apos;accès
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Supervisez les sites, pilotez l&apos;état des lecteurs et testez un passage de badge en
            temps réel.
          </p>
        </div>
        <button
          type="button"
          disabled={!canWrite}
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-xs hover:bg-blue-800 disabled:opacity-45"
        >
          <Plus className="h-4 w-4" />
          Nouvelle zone
        </button>
      </div>

      {/* Site Visual Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {siteCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={card.onClick}
            className="group relative h-40 overflow-hidden rounded-xl border border-slate-200 text-left shadow-2xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
          >
            <Image
              src={card.image}
              alt={card.title}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 text-white">
              <div>
                <p className="text-sm font-semibold">{card.title}</p>
                <p className="text-xs text-slate-200">{card.subtitle}</p>
              </div>
              <div className="text-right text-xs tabular-nums">
                <p className="font-semibold">{card.count}</p>
                <p className="text-[11px] text-slate-300">{card.occ}</p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Live Badge Reader Simulator */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Simulateur de lecteur de badge
              </h2>
              <p className="text-xs text-slate-500">
                Vérifiez l&apos;effet réel d&apos;une autorisation, d&apos;une révocation ou d&apos;un
                verrouillage de porte (événement enregistré au journal).
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSimulate} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="sim-user" className="mb-1 block text-[11px] font-medium text-slate-600">
              Porteur de badge
            </label>
            <select
              id="sim-user"
              value={simUserId}
              onChange={(e) => setSimUserId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName} — {u.badgeUid} ({USER_STATUS_META[u.status].label})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-4">
            <label htmlFor="sim-zone" className="mb-1 block text-[11px] font-medium text-slate-600">
              Lecteur / Zone
            </label>
            <select
              id="sim-zone"
              value={simZoneId}
              onChange={(e) => setSimZoneId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.code} · {z.name} ({DOOR_MODE_META[z.doorMode].label})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-1">
            <label htmlFor="sim-dir" className="mb-1 block text-[11px] font-medium text-slate-600">
              Sens
            </label>
            <select
              id="sim-dir"
              value={simDirection}
              onChange={(e) => setSimDirection(e.target.value as "entree" | "sortie")}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900"
            >
              <option value="entree">Entrée</option>
              <option value="sortie">Sortie</option>
            </select>
          </div>
          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={!canWrite || simBusy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45"
            >
              {simBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
              Présenter
            </button>
          </div>
        </form>

        {simResult && (
          <div
            className={`mt-3 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              simResult.granted
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <span className="flex items-center gap-2">
              {simResult.granted ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
              )}
              {simResult.message}
            </span>
            <span className="shrink-0 font-mono text-[11px] opacity-75">{simResult.time}</span>
          </div>
        )}
      </section>

      {/* Filters + Zones Grid */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Site"
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">Tous les sites</option>
              {SITES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Niveau de sécurité"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">Tous les niveaux</option>
              <option value="standard">Standard</option>
              <option value="sensible">Sensible</option>
              <option value="critique">Critique</option>
            </select>
            {(siteFilter !== "all" || levelFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSiteFilter("all");
                  setLevelFilter("all");
                }}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Afficher tout
              </button>
            )}
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {filteredZones.length} zone(s) affichée(s)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredZones.map((z) => {
            const pct = Math.min(100, Math.round((z.currentOccupancy / Math.max(1, z.capacity)) * 100));
            const isBusy = updatingId === z.id;
            return (
              <article
                key={z.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {z.code}
                        </span>
                        <SecurityLevelBadge level={z.securityLevel} />
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-slate-900">{z.name}</h3>
                      <p className="text-xs text-slate-500">
                        {z.site} · {z.floor} · {z.readerType}
                      </p>
                    </div>
                    <DoorModeBadge mode={z.doorMode} />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{z.description}</p>

                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {z.authorizedCount} badge(s) autorisé(s)
                      </span>
                      <span>
                        Occupation : {z.currentOccupancy}/{z.capacity} ({pct} %)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  {z.doorMode !== "normal" && (
                    <button
                      type="button"
                      disabled={!canWrite || isBusy}
                      onClick={() => void changeDoorMode(z, "normal")}
                      className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      Rétablir (Normal)
                    </button>
                  )}
                  {z.doorMode !== "maintenance" && (
                    <button
                      type="button"
                      disabled={!canWrite || isBusy}
                      onClick={() => void changeDoorMode(z, "maintenance")}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Maintenance
                    </button>
                  )}
                  {z.doorMode !== "verrouille" && (
                    <button
                      type="button"
                      disabled={!canWrite || isBusy}
                      onClick={() => setLockConfirm(z)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Verrouiller
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Lock confirmation modal */}
      {lockConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setLockConfirm(null)} />
          <div className="relative z-10 w-full max-w-sm rounded-2xl border border-rose-200 bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-semibold text-slate-900">
              Verrouiller {lockConfirm.code} — {lockConfirm.name} ?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Tous les passages de badge seront immédiatement refusés sur ce point d&apos;accès
              jusqu&apos;à son rétablissement manuel. L&apos;action est tracée en sévérité Critique.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLockConfirm(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void changeDoorMode(lockConfirm, "verrouille")}
                className="rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
              >
                Confirmer le verrouillage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Zone Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-950/45" onClick={() => setCreateOpen(false)} />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Ajouter une zone d&apos;accès</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateZone} className="space-y-3.5 p-5">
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
                    placeholder="PAR-C-03"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Étage *</label>
                  <input
                    type="text"
                    required
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nom de la zone *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Salle du Conseil"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Site *</label>
                  <select
                    value={site}
                    onChange={(e) => setSite(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {SITES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Criticité *</label>
                  <select
                    value={securityLevel}
                    onChange={(e) => setSecurityLevel(e.target.value as SecurityLevel)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="standard">Standard</option>
                    <option value="sensible">Sensible</option>
                    <option value="critique">Critique</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Type de lecteur *</label>
                  <select
                    value={readerType}
                    onChange={(e) => setReaderType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option>Lecteur NFC mural</option>
                    <option>Portique NFC / DESFire</option>
                    <option>NFC + Code PIN</option>
                    <option>Biométrie + NFC</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Capacité *</label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Description *</label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Précisez l'usage et les équipements de contrôle."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Créer la zone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
