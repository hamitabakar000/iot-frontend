import type {
  AccountType,
  AdminRole,
  AuditAction,
  AuditSeverity,
  BadgeStatus,
  DoorMode,
  SecurityLevel,
  UserStatus,
} from "@/db/schema";

export const SITES = ["Paris — Opéra", "Lyon — Part-Dieu"] as const;

export const DEPARTMENTS = [
  "Direction & RH",
  "Ingénierie & IT",
  "Sécurité & Sûreté",
  "Recherche & Développement",
  "Finance & Juridique",
  "Opérations & Logistique",
  "Partenaires externes",
] as const;

export const SCHEDULES = [
  "Heures ouvrées (07h30–19h30)",
  "Plage étendue (06h00–22h00)",
  "Accès permanent (24h/24 – 7j/7)",
  "Visiteur (09h00–18h00)",
  "Équipe de nuit (20h00–07h00)",
] as const;

export const REVOCATION_REASONS = [
  "Fin de contrat / départ",
  "Fin de mission prestataire",
  "Badge perdu ou volé",
  "Incident de sécurité",
  "Changement de poste",
  "Inactivité prolongée",
  "Demande de l'utilisateur",
  "Autre motif",
] as const;

export const PERMISSION_CATALOG = [
  { key: "zones.standard", label: "Accès zones standard", group: "Accès physique" },
  { key: "zones.sensible", label: "Accès zones sensibles", group: "Accès physique" },
  { key: "zones.critique", label: "Accès zones critiques", group: "Accès physique" },
  { key: "access.after_hours", label: "Passage hors heures ouvrées", group: "Accès physique" },
  { key: "access.escort_visitor", label: "Accompagnement de visiteurs", group: "Accès physique" },
  { key: "access.parking", label: "Parking souterrain sécurisé", group: "Accès physique" },
  { key: "access.vpn", label: "Accès distant / VPN associé", group: "Accès logique" },
  { key: "doors.override", label: "Déverrouillage d'urgence", group: "Sûreté" },
] as const;

export const USER_STATUS_META: Record<
  UserStatus,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  autorise: {
    label: "Autorisé",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
    dot: "bg-emerald-500",
  },
  en_attente: {
    label: "En attente",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    dot: "bg-amber-500",
  },
  revoque: {
    label: "Révoqué",
    bg: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-200",
    dot: "bg-rose-500",
  },
  suspendu: {
    label: "Suspendu",
    bg: "bg-slate-100",
    text: "text-slate-700",
    border: "border-slate-300",
    dot: "bg-slate-500",
  },
};

export const BADGE_STATUS_META: Record<
  BadgeStatus,
  { label: string; className: string }
> = {
  actif: { label: "Actif", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  inactif: { label: "Inactif", className: "bg-slate-100 text-slate-600 border-slate-200" },
  bloque: { label: "Bloqué", className: "bg-rose-50 text-rose-700 border-rose-200" },
};

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  salarie: "Salarié",
  prestataire: "Prestataire",
  visiteur: "Visiteur",
  stagiaire: "Stagiaire",
};

export const SECURITY_LEVEL_META: Record<
  SecurityLevel,
  { label: string; className: string; rank: number }
> = {
  standard: {
    label: "Standard",
    className: "bg-slate-100 text-slate-700 border-slate-200",
    rank: 1,
  },
  sensible: {
    label: "Sensible",
    className: "bg-amber-50 text-amber-800 border-amber-200",
    rank: 2,
  },
  critique: {
    label: "Critique",
    className: "bg-rose-50 text-rose-700 border-rose-200",
    rank: 3,
  },
};

export const DOOR_MODE_META: Record<
  DoorMode,
  { label: string; className: string; dot: string }
> = {
  normal: {
    label: "Opérationnel",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  verrouille: {
    label: "Verrouillé",
    className: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
  },
  maintenance: {
    label: "Maintenance",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
  },
};

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super-administrateur",
  security_manager: "Responsable sécurité",
  auditor: "Auditeur (lecture seule)",
};

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  USER_CREATED: "Création d'utilisateur",
  USER_AUTHORIZED: "Autorisation d'accès",
  USER_REVOKED: "Révocation d'accès",
  USER_SUSPENDED: "Suspension temporaire",
  USER_UPDATED: "Modification de fiche",
  USER_DELETED: "Suppression de compte",
  BADGE_RENEWED: "Renouvellement de badge",
  ZONE_CREATED: "Création de zone",
  ZONE_UPDATED: "Mise à jour de zone",
  ROLE_CREATED: "Création de profil",
  ROLE_UPDATED: "Mise à jour de profil",
  SETTINGS_UPDATED: "Politique modifiée",
  AUTH_LOGIN: "Connexion opérateur",
  AUTH_LOGOUT: "Déconnexion opérateur",
};

export const AUDIT_SEVERITY_META: Record<
  AuditSeverity,
  { label: string; className: string }
> = {
  info: { label: "Info", className: "bg-blue-50 text-blue-700 border-blue-200" },
  success: { label: "Validé", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  warning: { label: "Vigilance", className: "bg-amber-50 text-amber-700 border-amber-200" },
  critical: { label: "Critique", className: "bg-rose-50 text-rose-700 border-rose-200" },
};

export function generateBadgeUid(): string {
  const year = new Date().getFullYear();
  const num = Math.floor(1000 + Math.random() * 8999);
  return `BDG-${year}-${num}`;
}

export function getInitials(firstName: string, lastName: string): string {
  const f = firstName.trim().charAt(0) || "";
  const l = lastName.trim().charAt(0) || "";
  return (f + l).toUpperCase() || "??";
}

const AVATAR_PALETTES = [
  "bg-blue-100 text-blue-800",
  "bg-slate-200 text-slate-800",
  "bg-teal-100 text-teal-800",
  "bg-indigo-100 text-indigo-800",
  "bg-amber-100 text-amber-900",
  "bg-emerald-100 text-emerald-800",
  "bg-cyan-100 text-cyan-800",
];

export function getAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

export function formatDateFr(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeFr(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function toDateInputValue(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function normalizeConfirmKeyword(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function csvEscape(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
