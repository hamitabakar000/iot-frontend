import { z } from "zod";

export const uuidSchema = z.string().uuid("Identifiant invalide.");

export function isValidUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
    message: "Format de date invalide.",
  });

export const createUserSchema = z
  .object({
    firstName: z.string().trim().min(2, "Le prénom doit contenir au moins 2 caractères.").max(60),
    lastName: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères.").max(60),
    email: z.string().trim().toLowerCase().email("Adresse e-mail professionnelle invalide.").max(140),
    phone: z
      .string()
      .trim()
      .max(30, "Numéro de téléphone trop long.")
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    accountType: z.enum(["salarie", "prestataire", "visiteur", "stagiaire"]),
    department: z.string().trim().min(2, "Veuillez sélectionner un service.").max(80),
    site: z.string().trim().min(2, "Veuillez sélectionner un site principal.").max(80),
    roleId: z.string().uuid("Veuillez sélectionner un profil d'accès valide."),
    badgeUid: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^BDG-\d{4}-[A-Z0-9]{4,6}$/, "Format attendu : BDG-2026-1234.")
      .optional()
      .or(z.literal("")),
    zoneIds: z.array(z.string().uuid()).default([]),
    schedule: z.string().trim().min(3).max(80).default("Heures ouvrées (07h30–19h30)"),
    validFrom: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Date de début invalide."),
    validUntil: optionalDateString,
    activationMode: z.enum(["en_attente", "autoriser_immediatement"]).default("en_attente"),
    approvalNote: z.string().trim().max(400).optional().nullable(),
    confirmCritical: z.boolean().optional().default(false),
    sendInvite: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.accountType !== "salarie" && !data.validUntil) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["validUntil"],
        message:
          "La date d'expiration est obligatoire pour un prestataire, visiteur ou stagiaire.",
      });
    }
    if (data.validUntil && Date.parse(data.validUntil) < Date.parse(data.validFrom)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["validUntil"],
        message: "La date d'expiration doit être postérieure ou égale à la date de début.",
      });
    }
    if (data.activationMode === "autoriser_immediatement" && data.zoneIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["zoneIds"],
        message: "Sélectionnez au moins une zone pour une autorisation immédiate.",
      });
    }
    if (
      data.activationMode === "autoriser_immediatement" &&
      (!data.approvalNote || data.approvalNote.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["approvalNote"],
        message: "Indiquez une justification (min. 5 caractères) pour l'autorisation immédiate.",
      });
    }
  });

export const updateUserSchema = z.object({
  firstName: z.string().trim().min(2).max(60).optional(),
  lastName: z.string().trim().min(2).max(60).optional(),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  accountType: z.enum(["salarie", "prestataire", "visiteur", "stagiaire"]).optional(),
  department: z.string().trim().min(2).max(80).optional(),
  site: z.string().trim().min(2).max(80).optional(),
  roleId: z.string().uuid().optional(),
  schedule: z.string().trim().min(3).max(80).optional(),
  validUntil: optionalDateString,
  renewBadge: z.boolean().optional(),
});

export const authorizeUserSchema = z
  .object({
    roleId: z.string().uuid("Veuillez choisir un profil d'accès valide."),
    zoneIds: z
      .array(z.string().uuid())
      .min(1, "Sélectionnez au moins une zone d'accès à autoriser."),
    schedule: z.string().trim().min(3, "Veuillez sélectionner une plage horaire.").max(80),
    validFrom: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Date de début invalide."),
    validUntil: optionalDateString,
    approvalNote: z
      .string()
      .trim()
      .min(5, "Le motif d'approbation doit contenir au moins 5 caractères.")
      .max(500),
    notifyUser: z.boolean().default(true),
    confirmCritical: z.boolean().default(false),
    issueNewBadgeIfBlocked: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.validUntil && Date.parse(data.validUntil) < Date.parse(data.validFrom)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["validUntil"],
        message: "La date d'expiration ne peut pas précéder la date de début.",
      });
    }
  });

export const revokeUserSchema = z
  .object({
    mode: z.enum(["revoque", "suspendu"]).default("revoque"),
    effect: z.enum(["immediat", "programme"]).default("immediat"),
    scheduledAt: optionalDateString,
    suspendUntil: optionalDateString,
    reason: z.string().trim().min(3, "Veuillez sélectionner un motif obligatoire.").max(120),
    details: z
      .string()
      .trim()
      .min(8, "Précisez la justification (au moins 8 caractères) pour le journal d'audit.")
      .max(600),
    blockBadge: z.boolean().default(true),
    revokeSessions: z.boolean().default(true),
    notifyParties: z.boolean().default(true),
    confirmationText: z.string().trim().default(""),
    acknowledgeImpact: z.boolean().refine((v) => v === true, {
      message: "Vous devez cocher la case confirmant l'impact de cette action.",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.effect === "programme" && !data.scheduledAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["scheduledAt"],
        message: "Indiquez la date d'effet programmée.",
      });
    }
    if (data.mode === "suspendu" && !data.suspendUntil) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["suspendUntil"],
        message: "Indiquez une date de reprise estimée pour une suspension temporaire.",
      });
    }
  });

export const createZoneSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,4}-[A-Z0-9]{1,3}-\d{2}$/, "Format attendu : ex. PAR-B-04 ou LYO-A-03."),
  name: z.string().trim().min(3, "Nom de zone trop court.").max(80),
  site: z.string().trim().min(2).max(80),
  floor: z.string().trim().min(1, "Précisez l'étage.").max(30),
  securityLevel: z.enum(["standard", "sensible", "critique"]),
  readerType: z.string().trim().min(3).max(60),
  capacity: z.coerce.number().int().min(1).max(2000),
  description: z.string().trim().min(5, "Description requise (min. 5 caractères).").max(280),
});

export const updateZoneSchema = z.object({
  doorMode: z.enum(["normal", "verrouille", "maintenance"]).optional(),
  securityLevel: z.enum(["standard", "sensible", "critique"]).optional(),
  name: z.string().trim().min(3).max(80).optional(),
  readerType: z.string().trim().min(3).max(60).optional(),
  capacity: z.coerce.number().int().min(1).max(2000).optional(),
  reason: z.string().trim().max(240).optional(),
});

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{3,24}$/, "Code en majuscules/chiffres/underscore (3 à 24 car.)."),
  name: z.string().trim().min(3, "Nom du profil requis.").max(60),
  description: z.string().trim().min(5, "Description requise.").max(240),
  defaultSchedule: z.string().trim().min(3).max(80),
  maxClearance: z.enum(["standard", "sensible", "critique"]),
  permissions: z.array(z.string()).min(1, "Sélectionnez au moins une permission."),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(3).max(60).optional(),
  description: z.string().trim().min(5).max(240).optional(),
  defaultSchedule: z.string().trim().min(3).max(80).optional(),
  maxClearance: z.enum(["standard", "sensible", "critique"]).optional(),
  permissions: z.array(z.string()).optional(),
});

export const updateSettingsSchema = z.object({
  organizationName: z.string().trim().min(3).max(100),
  requireCriticalDoubleCheck: z.boolean(),
  requireRevokeKeyword: z.boolean(),
  defaultVisitorDays: z.coerce.number().int().min(1).max(30),
  defaultContractorDays: z.coerce.number().int().min(7).max(365),
  maxFailedAttempts: z.coerce.number().int().min(1).max(10),
  auditRetentionMonths: z.coerce.number().int().min(3).max(60),
  securityAlertEmail: z.string().trim().email("Adresse e-mail d'alerte invalide."),
  notifyOnCreate: z.boolean(),
  notifyOnAuthorize: z.boolean(),
  notifyOnRevoke: z.boolean(),
});

export const simulateAccessSchema = z.object({
  userId: z.string().uuid("Sélectionnez un utilisateur."),
  zoneId: z.string().uuid("Sélectionnez une zone."),
  direction: z.enum(["entree", "sortie"]).default("entree"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(1, "Le mot de passe est obligatoire."),
  otpCode: z.string().trim().optional(),
});

export function extractPgErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const direct = (err as { code?: unknown }).code;
  if (typeof direct === "string") return direct;
  const cause = (err as { cause?: unknown }).cause;
  if (cause && typeof cause === "object") {
    const nested = (cause as { code?: unknown }).code;
    if (typeof nested === "string") return nested;
  }
  return undefined;
}
