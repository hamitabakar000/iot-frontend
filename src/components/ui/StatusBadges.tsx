import type {
  AuditSeverity,
  BadgeStatus,
  DoorMode,
  SecurityLevel,
  UserStatus,
} from "@/db/schema";
import {
  AUDIT_SEVERITY_META,
  BADGE_STATUS_META,
  DOOR_MODE_META,
  getAvatarColor,
  getInitials,
  SECURITY_LEVEL_META,
  USER_STATUS_META,
} from "@/lib/constants";

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const meta = USER_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.bg} ${meta.text} ${meta.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function BadgeStatePill({ status }: { status: BadgeStatus }) {
  const meta = BADGE_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function SecurityLevelBadge({ level }: { level: SecurityLevel }) {
  const meta = SECURITY_LEVEL_META[level];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function DoorModeBadge({ mode }: { mode: DoorMode }) {
  const meta = DOOR_MODE_META[mode];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: AuditSeverity }) {
  const meta = AUDIT_SEVERITY_META[severity];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function UserAvatar({
  firstName,
  lastName,
  email,
  size = "md",
}: {
  firstName: string;
  lastName: string;
  email: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-12 w-12 text-base"
        : "h-9 w-9 text-xs";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizeClass} ${getAvatarColor(email)}`}
      aria-hidden="true"
    >
      {getInitials(firstName, lastName)}
    </span>
  );
}
