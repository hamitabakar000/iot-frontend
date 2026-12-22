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

export interface RoleDTO {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultSchedule: string;
  maxClearance: SecurityLevel;
  permissions: string[];
  isSystem: boolean;
  userCount: number;
}

export interface ZoneDTO {
  id: string;
  code: string;
  name: string;
  site: string;
  floor: string;
  securityLevel: SecurityLevel;
  readerType: string;
  doorMode: DoorMode;
  capacity: number;
  currentOccupancy: number;
  imageUrl: string | null;
  description: string;
  authorizedCount: number;
}

export interface UserZoneSummary {
  id: string;
  code: string;
  name: string;
  site: string;
  floor: string;
  securityLevel: SecurityLevel;
  doorMode: DoorMode;
}

export interface UserDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  accountType: AccountType;
  department: string;
  site: string;
  badgeUid: string;
  badgeStatus: BadgeStatus;
  roleId: string;
  roleName: string;
  roleCode: string;
  status: UserStatus;
  schedule: string;
  validFrom: string;
  validUntil: string | null;
  lastAccessAt: string | null;
  approvalNote: string | null;
  authorizedAt: string | null;
  authorizedBy: string | null;
  revocationReason: string | null;
  revocationDetails: string | null;
  revokedAt: string | null;
  revokedBy: string | null;
  scheduledRevocationAt: string | null;
  suspendUntil: string | null;
  inviteSent: boolean;
  createdAt: string;
  updatedAt: string;
  zones: UserZoneSummary[];
}

export interface AuditLogDTO {
  id: string;
  action: AuditAction;
  severity: AuditSeverity;
  actorName: string;
  actorEmail: string;
  targetType: string;
  targetId: string | null;
  targetLabel: string;
  summary: string;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string;
  createdAt: string;
}

export interface AccessEventDTO {
  id: string;
  userId: string | null;
  userName: string;
  badgeUid: string;
  zoneId: string | null;
  zoneName: string;
  zoneCode: string;
  site: string;
  direction: "entree" | "sortie";
  result: "accorde" | "refuse";
  denialReason: string | null;
  occurredAt: string;
}

export interface SettingsDTO {
  id: number;
  organizationName: string;
  requireCriticalDoubleCheck: boolean;
  requireRevokeKeyword: boolean;
  defaultVisitorDays: number;
  defaultContractorDays: number;
  maxFailedAttempts: number;
  auditRetentionMonths: number;
  securityAlertEmail: string;
  notifyOnCreate: boolean;
  notifyOnAuthorize: boolean;
  notifyOnRevoke: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface AdminAccountDTO {
  id: string;
  email: string;
  fullName: string;
  title: string;
  role: AdminRole;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
}

export interface DashboardDTO {
  site: string;
  kpis: {
    totalUsers: number;
    authorized: number;
    pending: number;
    revoked: number;
    suspended: number;
    events7d: number;
    granted7d: number;
    denied7d: number;
    activeZones: number;
    totalZones: number;
    alertZones: number;
  };
  chart: {
    dateKey: string;
    label: string;
    accordes: number;
    refuses: number;
  }[];
  pendingUsers: UserDTO[];
  recentAudit: AuditLogDTO[];
  zones: ZoneDTO[];
}
