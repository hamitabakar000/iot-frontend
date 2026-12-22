"use client";

import type { AccountType } from "@/db/schema";
import {
  ACCOUNT_TYPE_LABELS,
  DEPARTMENTS,
  formatDateFr,
  generateBadgeUid,
  SCHEDULES,
  SITES,
  toDateInputValue,
} from "@/lib/constants";
import type { RoleDTO, SettingsDTO, UserDTO, ZoneDTO } from "@/lib/types";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { SecurityLevelBadge } from "../ui/StatusBadges";
import { useToast } from "../ui/ToastProvider";

interface AddUserDrawerProps {
  open: boolean;
  onClose: () => void;
  roles: RoleDTO[];
  zones: ZoneDTO[];
  settings: SettingsDTO;
  onCreated: (user: UserDTO) => void;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

export function AddUserDrawer(props: AddUserDrawerProps) {
  if (!props.open) return null;
  return <AddUserDrawerInner {...props} />;
}

function AddUserDrawerInner({
  onClose,
  roles,
  zones,
  settings,
  onCreated,
}: AddUserDrawerProps) {
  const { notify } = useToast();
  const defaultRole = useMemo(
    () => roles.find((r) => r.code === "COLLABORATEUR") ?? roles[0],
    [roles]
  );

  const [step, setStep] = useState<"form" | "confirm">("form");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("salarie");
  const [department, setDepartment] = useState<string>(DEPARTMENTS[1]);
  const [site, setSite] = useState<string>(SITES[0]);
  const [roleId, setRoleId] = useState<string>(defaultRole?.id ?? "");
  const [badgeUid, setBadgeUid] = useState<string>(() => generateBadgeUid());
  const [zoneIds, setZoneIds] = useState<string[]>(() => {
    const defaultHall = zones.find((z) => z.code === "PAR-A-01");
    return defaultHall ? [defaultHall.id] : [];
  });
  const [schedule, setSchedule] = useState<string>(
    defaultRole?.defaultSchedule ?? SCHEDULES[0]
  );
  const [validFrom, setValidFrom] = useState<string>(() => toDateInputValue(new Date()));
  const [validUntil, setValidUntil] = useState<string>("");
  const [activationMode, setActivationMode] = useState<"en_attente" | "autoriser_immediatement">(
    "en_attente"
  );
  const [approvalNote, setApprovalNote] = useState("");
  const [confirmCritical, setConfirmCritical] = useState(false);
  const [sendInvite, setSendInvite] = useState(settings.notifyOnCreate);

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
  const selectedRole = roles.find((r) => r.id === roleId);
  const requiresConfirmStep =
    activationMode === "autoriser_immediatement" || hasCritical;

  const zonesBySite = useMemo(() => {
    const map = new Map<string, ZoneDTO[]>();
    for (const z of zones) {
      const list = map.get(z.site) ?? [];
      list.push(z);
      map.set(z.site, list);
    }
    return Array.from(map.entries());
  }, [zones]);

  function handleAccountTypeChange(next: AccountType) {
    setAccountType(next);
    if (next === "visiteur") {
      setValidUntil(addDaysIso(settings.defaultVisitorDays));
      const r = roles.find((x) => x.code === "VISITEUR");
      if (r) {
        setRoleId(r.id);
        setSchedule(r.defaultSchedule);
      }
    } else if (next === "prestataire") {
      setValidUntil(addDaysIso(settings.defaultContractorDays));
      const r = roles.find((x) => x.code === "PRESTATAIRE");
      if (r) {
        setRoleId(r.id);
        setSchedule(r.defaultSchedule);
      }
      setDepartment("Partenaires externes");
    } else if (next === "stagiaire") {
      setValidUntil(addDaysIso(120));
    } else {
      setValidUntil("");
    }
  }

  function handleRoleChange(nextRoleId: string) {
    setRoleId(nextRoleId);
    const found = roles.find((r) => r.id === nextRoleId);
    if (found) setSchedule(found.defaultSchedule);
  }

  function toggleZone(id: string) {
    setZoneIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function validateClient(): boolean {
    const errs: Record<string, string> = {};
    if (firstName.trim().length < 2) errs.firstName = "Minimum 2 caractères.";
    if (lastName.trim().length < 2) errs.lastName = "Minimum 2 caractères.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Saisissez une adresse e-mail professionnelle valide.";
    }
    if (!roleId) errs.roleId = "Sélectionnez un profil d'accès.";
    if (badgeUid.trim() && !/^BDG-\d{4}-[A-Z0-9]{4,6}$/i.test(badgeUid.trim())) {
      errs.badgeUid = "Format attendu : BDG-2026-1234.";
    }
    if (!validFrom) errs.validFrom = "Date de début requise.";
    if (accountType !== "salarie" && !validUntil) {
      errs.validUntil = "Obligatoire pour un compte temporaire (hors salarié).";
    }
    if (validFrom && validUntil && validUntil < validFrom) {
      errs.validUntil = "La date de fin doit être postérieure ou égale au début.";
    }
    if (activationMode === "autoriser_immediatement" && zoneIds.length === 0) {
      errs.zoneIds = "Sélectionnez au moins une zone pour autoriser immédiatement.";
    }
    if (activationMode === "autoriser_immediatement" && approvalNote.trim().length < 5) {
      errs.approvalNote = "Justification requise (min. 5 caractères).";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function submitToApi() {
    if (
      activationMode === "autoriser_immediatement" &&
      hasCritical &&
      settings.requireCriticalDoubleCheck &&
      !confirmCritical
    ) {
      setFieldErrors((prev) => ({
        ...prev,
        confirmCritical: "Cochez la confirmation d'habilitation pour les zones critiques.",
      }));
      return;
    }

    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          phone,
          accountType,
          department,
          site,
          roleId,
          badgeUid: badgeUid.trim().toUpperCase(),
          zoneIds,
          schedule,
          validFrom,
          validUntil: validUntil || null,
          activationMode,
          approvalNote: approvalNote || null,
          confirmCritical,
          sendInvite,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(payload.error || "Impossible de créer l'utilisateur.");
        if (payload.fieldErrors) {
          setFieldErrors(payload.fieldErrors);
          if (!payload.fieldErrors.confirmCritical) setStep("form");
        }
        return;
      }

      notify({
        variant: "success",
        title:
          activationMode === "autoriser_immediatement"
            ? "Utilisateur créé et autorisé"
            : "Utilisateur ajouté (en attente)",
        description: payload.message,
        href: payload.user ? `/utilisateurs/${payload.user.id}` : undefined,
        hrefLabel: "Voir la fiche",
      });
      onCreated(payload.user);
      onClose();
    } catch {
      setServerError("Erreur réseau. Vérifiez votre connexion puis réessayez.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError(null);
    if (!validateClient()) return;
    if (requiresConfirmStep && step === "form") {
      setStep("confirm");
      return;
    }
    void submitToApi();
  }

  const inputClass = (hasErr?: boolean) =>
    `w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
      hasErr
        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
        : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="add-user-title">
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
        onClick={() => !submitting && onClose()}
      />
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-blue-200">
              <UserPlus className="h-4 w-4" />
            </span>
            <div>
              <h2 id="add-user-title" className="text-base font-semibold text-slate-900">
                {step === "form" ? "Ajouter un utilisateur" : "Confirmer la création"}
              </h2>
              <p className="text-xs text-slate-500">
                {step === "form"
                  ? "Renseignez l'identité, le badge RFID/NFC et le périmètre d'accès initial."
                  : "Vérifiez le récapitulatif avant d'enregistrer ce compte sensible."}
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

        {/* Body */}
        <form id="add-user-form" onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto px-6 py-5" noValidate>
          {serverError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{serverError}</span>
            </div>
          )}

          {step === "form" ? (
            <div className="space-y-6">
              {/* Identité */}
              <section className="space-y-3.5">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  1. Identité & contact
                </h3>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="au-first" className="mb-1 block text-xs font-medium text-slate-700">
                      Prénom <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="au-first"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ex. Léa"
                      className={inputClass(Boolean(fieldErrors.firstName))}
                    />
                    {fieldErrors.firstName && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.firstName}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="au-last" className="mb-1 block text-xs font-medium text-slate-700">
                      Nom <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="au-last"
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ex. Martin"
                      className={inputClass(Boolean(fieldErrors.lastName))}
                    />
                    {fieldErrors.lastName && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.lastName}</p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="au-email" className="mb-1 block text-xs font-medium text-slate-700">
                      E-mail professionnel <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="au-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="lea.martin@meridien.fr"
                      className={inputClass(Boolean(fieldErrors.email))}
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="au-phone" className="mb-1 block text-xs font-medium text-slate-700">
                      Téléphone <span className="text-slate-400">(optionnel)</span>
                    </label>
                    <input
                      id="au-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+33 6 12 34 56 78"
                      className={inputClass(Boolean(fieldErrors.phone))}
                    />
                  </div>
                </div>
              </section>

              {/* Rattachement & badge */}
              <section className="space-y-3.5 border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  2. Rattachement, profil & badge
                </h3>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="au-type" className="mb-1 block text-xs font-medium text-slate-700">
                      Type de compte <span className="text-rose-600">*</span>
                    </label>
                    <select
                      id="au-type"
                      value={accountType}
                      onChange={(e) => handleAccountTypeChange(e.target.value as AccountType)}
                      className={inputClass()}
                    >
                      {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((k) => (
                        <option key={k} value={k}>
                          {ACCOUNT_TYPE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="au-site" className="mb-1 block text-xs font-medium text-slate-700">
                      Site principal <span className="text-rose-600">*</span>
                    </label>
                    <select
                      id="au-site"
                      value={site}
                      onChange={(e) => setSite(e.target.value)}
                      className={inputClass()}
                    >
                      {SITES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="au-dept" className="mb-1 block text-xs font-medium text-slate-700">
                      Service / Département <span className="text-rose-600">*</span>
                    </label>
                    <select
                      id="au-dept"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className={inputClass()}
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="au-role" className="mb-1 block text-xs font-medium text-slate-700">
                      Profil d&apos;accès <span className="text-rose-600">*</span>
                    </label>
                    <select
                      id="au-role"
                      value={roleId}
                      onChange={(e) => handleRoleChange(e.target.value)}
                      className={inputClass(Boolean(fieldErrors.roleId))}
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="au-badge" className="mb-1 block text-xs font-medium text-slate-700">
                      N° de badge RFID / NFC
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="au-badge"
                        type="text"
                        value={badgeUid}
                        onChange={(e) => setBadgeUid(e.target.value.toUpperCase())}
                        placeholder="BDG-2026-4821"
                        className={`${inputClass(Boolean(fieldErrors.badgeUid))} font-mono text-xs`}
                      />
                      <button
                        type="button"
                        onClick={() => setBadgeUid(generateBadgeUid())}
                        title="Générer un identifiant unique"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Générer
                      </button>
                    </div>
                    {fieldErrors.badgeUid && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.badgeUid}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="au-schedule" className="mb-1 block text-xs font-medium text-slate-700">
                      Plage horaire
                    </label>
                    <select
                      id="au-schedule"
                      value={schedule}
                      onChange={(e) => setSchedule(e.target.value)}
                      className={inputClass()}
                    >
                      {SCHEDULES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="au-from" className="mb-1 block text-xs font-medium text-slate-700">
                      Date de début <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="au-from"
                      type="date"
                      value={validFrom}
                      onChange={(e) => setValidFrom(e.target.value)}
                      className={inputClass(Boolean(fieldErrors.validFrom))}
                    />
                    {fieldErrors.validFrom && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.validFrom}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="au-until" className="mb-1 block text-xs font-medium text-slate-700">
                      Date d&apos;expiration{" "}
                      {accountType !== "salarie" ? (
                        <span className="text-rose-600">*</span>
                      ) : (
                        <span className="text-slate-400">(permanent si vide)</span>
                      )}
                    </label>
                    <input
                      id="au-until"
                      type="date"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className={inputClass(Boolean(fieldErrors.validUntil))}
                    />
                    {fieldErrors.validUntil && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.validUntil}</p>
                    )}
                  </div>
                </div>
              </section>

              {/* Zones */}
              <section className="space-y-3 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    3. Zones demandées ({zoneIds.length})
                  </h3>
                  {activationMode === "autoriser_immediatement" && (
                    <span className="text-[11px] font-medium text-rose-600">
                      Min. 1 zone requise
                    </span>
                  )}
                </div>
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  {zonesBySite.map(([siteName, siteZones]) => (
                    <div key={siteName}>
                      <p className="mb-1.5 text-[11px] font-semibold text-slate-600">{siteName}</p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {siteZones.map((z) => {
                          const checked = zoneIds.includes(z.id);
                          return (
                            <label
                              key={z.id}
                              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                checked
                                  ? "border-blue-300 bg-blue-50/70 text-slate-900"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleZone(z.id)}
                                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                                />
                                <span className="font-mono text-[11px] text-slate-500">
                                  {z.code}
                                </span>
                                <span className="truncate font-medium">{z.name}</span>
                              </span>
                              <SecurityLevelBadge level={z.securityLevel} />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                {fieldErrors.zoneIds && (
                  <p className="text-xs text-rose-600">{fieldErrors.zoneIds}</p>
                )}
                {hasCritical && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      <strong>Attention :</strong> au moins une zone de niveau{" "}
                      <strong>Critique</strong> est sélectionnée. Une étape de vérification sera
                      affichée avant validation.
                    </span>
                  </div>
                )}
              </section>

              {/* Activation */}
              <section className="space-y-3 border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  4. Mode d&apos;activation
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label
                    className={`cursor-pointer rounded-xl border p-3 text-xs transition-colors ${
                      activationMode === "en_attente"
                        ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-slate-900">
                      <input
                        type="radio"
                        name="activationMode"
                        checked={activationMode === "en_attente"}
                        onChange={() => setActivationMode("en_attente")}
                        className="text-blue-600"
                      />
                      En attente (recommandé)
                    </div>
                    <p className="mt-1 pl-5 text-[11px] text-slate-600">
                      Badge inactif jusqu&apos;à validation explicite par un responsable.
                    </p>
                  </label>
                  <label
                    className={`cursor-pointer rounded-xl border p-3 text-xs transition-colors ${
                      activationMode === "autoriser_immediatement"
                        ? "border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600/20"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-slate-900">
                      <input
                        type="radio"
                        name="activationMode"
                        checked={activationMode === "autoriser_immediatement"}
                        onChange={() => setActivationMode("autoriser_immediatement")}
                        className="text-emerald-600"
                      />
                      Autoriser immédiatement
                    </div>
                    <p className="mt-1 pl-5 text-[11px] text-slate-600">
                      Active le badge dès la création avec justification et récapitulatif.
                    </p>
                  </label>
                </div>

                {activationMode === "autoriser_immediatement" && (
                  <div>
                    <label htmlFor="au-note" className="mb-1 block text-xs font-medium text-slate-700">
                      Justification d&apos;autorisation immédiate{" "}
                      <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="au-note"
                      rows={2}
                      value={approvalNote}
                      onChange={(e) => setApprovalNote(e.target.value)}
                      placeholder="Ex. Arrivée confirmée par la DRH, ticket #RH-2026-204."
                      className={inputClass(Boolean(fieldErrors.approvalNote))}
                    />
                    {fieldErrors.approvalNote && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.approvalNote}</p>
                    )}
                  </div>
                )}

                <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={sendInvite}
                    onChange={(e) => setSendInvite(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  Envoyer l&apos;e-mail d&apos;invitation et les consignes de retrait du badge
                </label>
              </section>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Vérification avant enregistrement
                </div>
                <p className="mt-1 leading-relaxed">
                  {activationMode === "autoriser_immediatement"
                    ? "Vous êtes sur le point de créer ce compte avec activation immédiate du badge. Cette action sera inscrite dans le journal d'audit."
                    : "La demande inclut une zone de niveau Critique. Le badge restera inactif jusqu'à son autorisation finale."}
                </p>
              </div>

              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white text-xs">
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Utilisateur</dt>
                  <dd className="font-semibold text-slate-900">
                    {firstName} {lastName} ({ACCOUNT_TYPE_LABELS[accountType]})
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">E-mail</dt>
                  <dd className="text-slate-900">{email}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Badge attribué</dt>
                  <dd className="font-mono font-medium text-slate-900">{badgeUid}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Site & profil</dt>
                  <dd className="text-right text-slate-900">
                    {site} · {selectedRole?.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Validité</dt>
                  <dd className="text-slate-900 tabular-nums">
                    Du {formatDateFr(validFrom)}{" "}
                    {validUntil ? `au ${formatDateFr(validUntil)}` : "· Permanent"}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">Statut initial</dt>
                  <dd className="font-semibold text-slate-900">
                    {activationMode === "autoriser_immediatement"
                      ? "Autorisé (badge actif)"
                      : "En attente (badge inactif)"}
                  </dd>
                </div>
                <div className="px-4 py-2.5">
                  <dt className="mb-1.5 text-slate-500">
                    Zones sélectionnées ({selectedZones.length})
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
              </dl>

              {activationMode === "autoriser_immediatement" &&
                hasCritical &&
                settings.requireCriticalDoubleCheck && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5">
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs font-medium text-rose-900">
                      <input
                        type="checkbox"
                        checked={confirmCritical}
                        onChange={(e) => setConfirmCritical(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-rose-300 text-rose-600 focus:ring-rose-600"
                      />
                      <span>
                        Je confirme avoir vérifié l&apos;habilitation de sécurité requise pour
                        autoriser l&apos;accès aux zones de niveau Critique.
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
              Modifier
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
            form="add-user-form"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {step === "form" && requiresConfirmStep
              ? "Vérifier et continuer"
              : activationMode === "autoriser_immediatement"
                ? "Confirmer et autoriser"
                : "Créer l'utilisateur"}
          </button>
        </div>
      </div>
    </div>
  );
}
