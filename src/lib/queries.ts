import { db } from "@/db";
import {
  accessEvents,
  accessRoles,
  accessUsers,
  accessZones,
  adminAccounts,
  auditLogs,
  securitySettings,
  userZoneGrants,
} from "@/db/schema";
import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import type {
  AccessEventDTO,
  AdminAccountDTO,
  AuditLogDTO,
  DashboardDTO,
  RoleDTO,
  SettingsDTO,
  UserDTO,
  UserZoneSummary,
  ZoneDTO,
} from "./types";

function iso(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

export async function getSettings(): Promise<SettingsDTO> {
  const [row] = await db
    .select()
    .from(securitySettings)
    .where(eq(securitySettings.id, 1))
    .limit(1);

  if (row) {
    return {
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  return {
    id: 1,
    organizationName: "Sentinelle — Groupe Méridien",
    requireCriticalDoubleCheck: true,
    requireRevokeKeyword: true,
    defaultVisitorDays: 1,
    defaultContractorDays: 90,
    maxFailedAttempts: 3,
    auditRetentionMonths: 12,
    securityAlertEmail: "securite@sentinelle-acces.fr",
    notifyOnCreate: true,
    notifyOnAuthorize: true,
    notifyOnRevoke: true,
    updatedAt: new Date().toISOString(),
    updatedBy: "Système",
  };
}

export async function getRolesWithCounts(): Promise<RoleDTO[]> {
  const [roles, users] = await Promise.all([
    db.select().from(accessRoles).orderBy(asc(accessRoles.name)),
    db.select({ roleId: accessUsers.roleId }).from(accessUsers),
  ]);

  const counts = new Map<string, number>();
  for (const u of users) {
    counts.set(u.roleId, (counts.get(u.roleId) ?? 0) + 1);
  }

  return roles.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    defaultSchedule: r.defaultSchedule,
    maxClearance: r.maxClearance,
    permissions: Array.isArray(r.permissions) ? r.permissions : [],
    isSystem: r.isSystem,
    userCount: counts.get(r.id) ?? 0,
  }));
}

export async function getZonesWithCounts(siteFilter?: string): Promise<ZoneDTO[]> {
  const zones =
    siteFilter && siteFilter !== "all"
      ? await db
          .select()
          .from(accessZones)
          .where(eq(accessZones.site, siteFilter))
          .orderBy(asc(accessZones.code))
      : await db.select().from(accessZones).orderBy(asc(accessZones.code));

  const grants = await db
    .select({
      zoneId: userZoneGrants.zoneId,
      status: accessUsers.status,
    })
    .from(userZoneGrants)
    .innerJoin(accessUsers, eq(userZoneGrants.userId, accessUsers.id));

  const counts = new Map<string, number>();
  for (const g of grants) {
    if (g.status === "autorise") {
      counts.set(g.zoneId, (counts.get(g.zoneId) ?? 0) + 1);
    }
  }

  return zones.map((z) => ({
    id: z.id,
    code: z.code,
    name: z.name,
    site: z.site,
    floor: z.floor,
    securityLevel: z.securityLevel,
    readerType: z.readerType,
    doorMode: z.doorMode,
    capacity: z.capacity,
    currentOccupancy: z.currentOccupancy,
    imageUrl: z.imageUrl,
    description: z.description,
    authorizedCount: counts.get(z.id) ?? 0,
  }));
}

export async function getUsersWithRelations(filters?: {
  status?: string;
  site?: string;
  roleId?: string;
  department?: string;
  q?: string;
}): Promise<UserDTO[]> {
  const conditions = [];
  if (
    filters?.status &&
    ["en_attente", "autorise", "revoque", "suspendu"].includes(filters.status)
  ) {
    conditions.push(
      eq(
        accessUsers.status,
        filters.status as "en_attente" | "autorise" | "revoque" | "suspendu"
      )
    );
  }
  if (filters?.site && filters.site !== "all") {
    conditions.push(eq(accessUsers.site, filters.site));
  }
  if (filters?.roleId && filters.roleId !== "all") {
    conditions.push(eq(accessUsers.roleId, filters.roleId));
  }
  if (filters?.department && filters.department !== "all") {
    conditions.push(eq(accessUsers.department, filters.department));
  }

  const rows = await db
    .select({
      user: accessUsers,
      roleName: accessRoles.name,
      roleCode: accessRoles.code,
    })
    .from(accessUsers)
    .innerJoin(accessRoles, eq(accessUsers.roleId, accessRoles.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(accessUsers.createdAt), asc(accessUsers.lastName));

  const userIds = rows.map((r) => r.user.id);
  const zonesByUser = new Map<string, UserZoneSummary[]>();

  if (userIds.length > 0) {
    const grantRows = await db
      .select({
        userId: userZoneGrants.userId,
        id: accessZones.id,
        code: accessZones.code,
        name: accessZones.name,
        site: accessZones.site,
        floor: accessZones.floor,
        securityLevel: accessZones.securityLevel,
        doorMode: accessZones.doorMode,
      })
      .from(userZoneGrants)
      .innerJoin(accessZones, eq(userZoneGrants.zoneId, accessZones.id))
      .where(inArray(userZoneGrants.userId, userIds))
      .orderBy(asc(accessZones.code));

    for (const g of grantRows) {
      const list = zonesByUser.get(g.userId) ?? [];
      list.push({
        id: g.id,
        code: g.code,
        name: g.name,
        site: g.site,
        floor: g.floor,
        securityLevel: g.securityLevel,
        doorMode: g.doorMode,
      });
      zonesByUser.set(g.userId, list);
    }
  }

  const mapped: UserDTO[] = rows.map(({ user, roleName, roleCode }) => ({
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    accountType: user.accountType,
    department: user.department,
    site: user.site,
    badgeUid: user.badgeUid,
    badgeStatus: user.badgeStatus,
    roleId: user.roleId,
    roleName,
    roleCode,
    status: user.status,
    schedule: user.schedule,
    validFrom: user.validFrom.toISOString(),
    validUntil: iso(user.validUntil),
    lastAccessAt: iso(user.lastAccessAt),
    approvalNote: user.approvalNote,
    authorizedAt: iso(user.authorizedAt),
    authorizedBy: user.authorizedBy,
    revocationReason: user.revocationReason,
    revocationDetails: user.revocationDetails,
    revokedAt: iso(user.revokedAt),
    revokedBy: user.revokedBy,
    scheduledRevocationAt: iso(user.scheduledRevocationAt),
    suspendUntil: iso(user.suspendUntil),
    inviteSent: user.inviteSent,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    zones: zonesByUser.get(user.id) ?? [],
  }));

  const statusOrder: Record<string, number> = {
    en_attente: 0,
    autorise: 1,
    suspendu: 2,
    revoque: 3,
  };
  mapped.sort((a, b) => {
    const diff = (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
    if (diff !== 0) return diff;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const q = filters?.q?.trim().toLowerCase();
  if (!q) return mapped;

  return mapped.filter((u) => {
    const hay = `${u.firstName} ${u.lastName} ${u.email} ${u.badgeUid} ${u.department} ${u.roleName}`.toLowerCase();
    return hay.includes(q);
  });
}

export async function getUserById(id: string): Promise<UserDTO | null> {
  const [row] = await db
    .select({
      user: accessUsers,
      roleName: accessRoles.name,
      roleCode: accessRoles.code,
    })
    .from(accessUsers)
    .innerJoin(accessRoles, eq(accessUsers.roleId, accessRoles.id))
    .where(eq(accessUsers.id, id))
    .limit(1);

  if (!row) return null;

  const grantRows = await db
    .select({
      id: accessZones.id,
      code: accessZones.code,
      name: accessZones.name,
      site: accessZones.site,
      floor: accessZones.floor,
      securityLevel: accessZones.securityLevel,
      doorMode: accessZones.doorMode,
    })
    .from(userZoneGrants)
    .innerJoin(accessZones, eq(userZoneGrants.zoneId, accessZones.id))
    .where(eq(userZoneGrants.userId, id))
    .orderBy(asc(accessZones.code));

  const { user, roleName, roleCode } = row;
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    accountType: user.accountType,
    department: user.department,
    site: user.site,
    badgeUid: user.badgeUid,
    badgeStatus: user.badgeStatus,
    roleId: user.roleId,
    roleName,
    roleCode,
    status: user.status,
    schedule: user.schedule,
    validFrom: user.validFrom.toISOString(),
    validUntil: iso(user.validUntil),
    lastAccessAt: iso(user.lastAccessAt),
    approvalNote: user.approvalNote,
    authorizedAt: iso(user.authorizedAt),
    authorizedBy: user.authorizedBy,
    revocationReason: user.revocationReason,
    revocationDetails: user.revocationDetails,
    revokedAt: iso(user.revokedAt),
    revokedBy: user.revokedBy,
    scheduledRevocationAt: iso(user.scheduledRevocationAt),
    suspendUntil: iso(user.suspendUntil),
    inviteSent: user.inviteSent,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    zones: grantRows,
  };
}

export async function getUserStatusCounts(site?: string) {
  const rows =
    site && site !== "all"
      ? await db
          .select({ status: accessUsers.status })
          .from(accessUsers)
          .where(eq(accessUsers.site, site))
      : await db.select({ status: accessUsers.status }).from(accessUsers);

  const counts = {
    all: rows.length,
    autorise: 0,
    en_attente: 0,
    revoque: 0,
    suspendu: 0,
  };
  for (const r of rows) {
    counts[r.status] += 1;
  }
  return counts;
}

export async function getAuditLogs(limit = 100): Promise<AuditLogDTO[]> {
  const rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    severity: r.severity,
    actorName: r.actorName,
    actorEmail: r.actorEmail,
    targetType: r.targetType,
    targetId: r.targetId,
    targetLabel: r.targetLabel,
    summary: r.summary,
    reason: r.reason,
    metadata: r.metadata ?? null,
    ipAddress: r.ipAddress,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getAccessEvents(limit = 120): Promise<AccessEventDTO[]> {
  const rows = await db
    .select()
    .from(accessEvents)
    .orderBy(desc(accessEvents.occurredAt))
    .limit(limit);

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    userName: r.userName,
    badgeUid: r.badgeUid,
    zoneId: r.zoneId,
    zoneName: r.zoneName,
    zoneCode: r.zoneCode,
    site: r.site,
    direction: r.direction,
    result: r.result,
    denialReason: r.denialReason,
    occurredAt: r.occurredAt.toISOString(),
  }));
}

export async function getAdminAccountsSafe(): Promise<AdminAccountDTO[]> {
  const rows = await db
    .select({
      id: adminAccounts.id,
      email: adminAccounts.email,
      fullName: adminAccounts.fullName,
      title: adminAccounts.title,
      role: adminAccounts.role,
      mfaEnabled: adminAccounts.mfaEnabled,
      lastLoginAt: adminAccounts.lastLoginAt,
    })
    .from(adminAccounts)
    .orderBy(asc(adminAccounts.fullName));

  return rows.map((r) => ({
    ...r,
    lastLoginAt: iso(r.lastLoginAt),
  }));
}

export async function getDashboardData(site = "all"): Promise<DashboardDTO> {
  const since = new Date();
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);

  const [users, zones, recentAudit, events] = await Promise.all([
    getUsersWithRelations({ site }),
    getZonesWithCounts(site),
    getAuditLogs(6),
    site && site !== "all"
      ? db
          .select()
          .from(accessEvents)
          .where(and(gte(accessEvents.occurredAt, since), eq(accessEvents.site, site)))
      : db.select().from(accessEvents).where(gte(accessEvents.occurredAt, since)),
  ]);

  let authorized = 0;
  let pending = 0;
  let revoked = 0;
  let suspended = 0;
  for (const u of users) {
    if (u.status === "autorise") authorized += 1;
    else if (u.status === "en_attente") pending += 1;
    else if (u.status === "revoque") revoked += 1;
    else if (u.status === "suspendu") suspended += 1;
  }

  // Build 7-day buckets
  const dayFormatter = new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "2-digit",
  });
  const buckets = new Map<string, { dateKey: string; label: string; accordes: number; refuses: number }>();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    const rawLabel = dayFormatter.format(d).replace(".", "");
    const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    buckets.set(key, { dateKey: key, label, accordes: 0, refuses: 0 });
  }

  let granted7d = 0;
  let denied7d = 0;
  for (const ev of events) {
    const d = ev.occurredAt;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    const bucket = buckets.get(key);
    if (ev.result === "accorde") {
      granted7d += 1;
      if (bucket) bucket.accordes += 1;
    } else {
      denied7d += 1;
      if (bucket) bucket.refuses += 1;
    }
  }

  const activeZones = zones.filter((z) => z.doorMode === "normal").length;
  const alertZones = zones.length - activeZones;

  return {
    site,
    kpis: {
      totalUsers: users.length,
      authorized,
      pending,
      revoked,
      suspended,
      events7d: granted7d + denied7d,
      granted7d,
      denied7d,
      activeZones,
      totalZones: zones.length,
      alertZones,
    },
    chart: Array.from(buckets.values()),
    pendingUsers: users.filter((u) => u.status === "en_attente").slice(0, 5),
    recentAudit,
    zones,
  };
}
