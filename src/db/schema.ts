import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export type AdminRole = "super_admin" | "security_manager" | "auditor";
export type SecurityLevel = "standard" | "sensible" | "critique";
export type DoorMode = "normal" | "verrouille" | "maintenance";
export type AccountType = "salarie" | "prestataire" | "visiteur" | "stagiaire";
export type UserStatus = "en_attente" | "autorise" | "revoque" | "suspendu";
export type BadgeStatus = "actif" | "inactif" | "bloque";
export type AuditSeverity = "info" | "success" | "warning" | "critical";
export type AuditAction =
  | "USER_CREATED"
  | "USER_AUTHORIZED"
  | "USER_REVOKED"
  | "USER_SUSPENDED"
  | "USER_UPDATED"
  | "USER_DELETED"
  | "BADGE_RENEWED"
  | "ZONE_CREATED"
  | "ZONE_UPDATED"
  | "ROLE_CREATED"
  | "ROLE_UPDATED"
  | "SETTINGS_UPDATED"
  | "AUTH_LOGIN"
  | "AUTH_LOGOUT";

export const adminAccounts = pgTable("admin_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  title: text("title").notNull(),
  role: text("role").$type<AdminRole>().notNull().default("security_manager"),
  passwordHash: text("password_hash").notNull(),
  mfaEnabled: boolean("mfa_enabled").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const adminSessions = pgTable("admin_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  adminId: uuid("admin_id")
    .notNull()
    .references(() => adminAccounts.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const accessRoles = pgTable("access_roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  defaultSchedule: text("default_schedule").notNull(),
  maxClearance: text("max_clearance").$type<SecurityLevel>().notNull().default("standard"),
  permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const accessZones = pgTable("access_zones", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  site: text("site").notNull(),
  floor: text("floor").notNull(),
  securityLevel: text("security_level").$type<SecurityLevel>().notNull().default("standard"),
  readerType: text("reader_type").notNull(),
  doorMode: text("door_mode").$type<DoorMode>().notNull().default("normal"),
  capacity: integer("capacity").notNull().default(50),
  currentOccupancy: integer("current_occupancy").notNull().default(0),
  imageUrl: text("image_url"),
  description: text("description").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const accessUsers = pgTable("access_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  accountType: text("account_type").$type<AccountType>().notNull().default("salarie"),
  department: text("department").notNull(),
  site: text("site").notNull(),
  badgeUid: text("badge_uid").notNull().unique(),
  badgeStatus: text("badge_status").$type<BadgeStatus>().notNull().default("inactif"),
  roleId: uuid("role_id")
    .notNull()
    .references(() => accessRoles.id, { onDelete: "restrict" }),
  status: text("status").$type<UserStatus>().notNull().default("en_attente"),
  schedule: text("schedule").notNull().default("Heures ouvrées (07h30–19h30)"),
  validFrom: timestamp("valid_from", { withTimezone: true }).defaultNow().notNull(),
  validUntil: timestamp("valid_until", { withTimezone: true }),
  lastAccessAt: timestamp("last_access_at", { withTimezone: true }),
  approvalNote: text("approval_note"),
  authorizedAt: timestamp("authorized_at", { withTimezone: true }),
  authorizedBy: text("authorized_by"),
  revocationReason: text("revocation_reason"),
  revocationDetails: text("revocation_details"),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokedBy: text("revoked_by"),
  scheduledRevocationAt: timestamp("scheduled_revocation_at", { withTimezone: true }),
  suspendUntil: timestamp("suspend_until", { withTimezone: true }),
  inviteSent: boolean("invite_sent").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const userZoneGrants = pgTable(
  "user_zone_grants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => accessUsers.id, { onDelete: "cascade" }),
    zoneId: uuid("zone_id")
      .notNull()
      .references(() => accessZones.id, { onDelete: "cascade" }),
    grantedBy: text("granted_by").notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_zone_grants_user_zone_idx").on(table.userId, table.zoneId)]
);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  action: text("action").$type<AuditAction>().notNull(),
  severity: text("severity").$type<AuditSeverity>().notNull().default("info"),
  actorName: text("actor_name").notNull(),
  actorEmail: text("actor_email").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id"),
  targetLabel: text("target_label").notNull(),
  summary: text("summary").notNull(),
  reason: text("reason"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  ipAddress: text("ip_address").notNull().default("10.24.0.12"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const accessEvents = pgTable("access_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => accessUsers.id, { onDelete: "set null" }),
  userName: text("user_name").notNull(),
  badgeUid: text("badge_uid").notNull(),
  zoneId: uuid("zone_id").references(() => accessZones.id, { onDelete: "set null" }),
  zoneName: text("zone_name").notNull(),
  zoneCode: text("zone_code").notNull(),
  site: text("site").notNull(),
  direction: text("direction").$type<"entree" | "sortie">().notNull().default("entree"),
  result: text("result").$type<"accorde" | "refuse">().notNull(),
  denialReason: text("denial_reason"),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
});

export const securitySettings = pgTable("security_settings", {
  id: integer("id").primaryKey().default(1),
  organizationName: text("organization_name").notNull().default("Sentinelle — Groupe Méridien"),
  requireCriticalDoubleCheck: boolean("require_critical_double_check").notNull().default(true),
  requireRevokeKeyword: boolean("require_revoke_keyword").notNull().default(true),
  defaultVisitorDays: integer("default_visitor_days").notNull().default(1),
  defaultContractorDays: integer("default_contractor_days").notNull().default(90),
  maxFailedAttempts: integer("max_failed_attempts").notNull().default(3),
  auditRetentionMonths: integer("audit_retention_months").notNull().default(12),
  securityAlertEmail: text("security_alert_email").notNull().default("securite@sentinelle-acces.fr"),
  notifyOnCreate: boolean("notify_on_create").notNull().default(true),
  notifyOnAuthorize: boolean("notify_on_authorize").notNull().default(true),
  notifyOnRevoke: boolean("notify_on_revoke").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  updatedBy: text("updated_by").notNull().default("Camille Laurent"),
});
