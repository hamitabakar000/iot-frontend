import { db } from "@/db";
import { accessEvents, accessRoles, accessUsers, auditLogs } from "@/db/schema";
import { extractClientIp, requireSuperAdmin, requireWriteOperator } from "@/lib/auth";
import { generateBadgeUid } from "@/lib/constants";
import { getUserById } from "@/lib/queries";
import { extractPgErrorCode, isValidUuid, updateUserSchema } from "@/lib/validation";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Identifiant utilisateur invalide." }, { status: 400 });
  }

  try {
    const user = await getUserById(id);
    if (!user) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    const [logs, events] = await Promise.all([
      db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.targetId, id))
        .orderBy(desc(auditLogs.createdAt))
        .limit(30),
      db
        .select()
        .from(accessEvents)
        .where(eq(accessEvents.userId, id))
        .orderBy(desc(accessEvents.occurredAt))
        .limit(30),
    ]);

    return NextResponse.json({
      user,
      auditLogs: logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
      accessEvents: events.map((e) => ({ ...e, occurredAt: e.occurredAt.toISOString() })),
    });
  } catch (err) {
    console.error("GET /api/users/[id] error:", err);
    return NextResponse.json(
      { error: "Impossible de charger la fiche utilisateur." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireWriteOperator(req);
  if ("response" in auth) return auth.response;
  const { operator } = auth;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Identifiant utilisateur invalide." }, { status: 400 });
  }

  try {
    const [existing] = await db
      .select()
      .from(accessUsers)
      .where(eq(accessUsers.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de mise à jour invalides." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.roleId) {
      const [role] = await db
        .select({ id: accessRoles.id })
        .from(accessRoles)
        .where(eq(accessRoles.id, data.roleId))
        .limit(1);
      if (!role) {
        return NextResponse.json({ error: "Profil d'accès introuvable." }, { status: 400 });
      }
    }

    const nextBadgeUid = data.renewBadge ? generateBadgeUid() : existing.badgeUid;
    const nextBadgeStatus = data.renewBadge
      ? existing.status === "autorise"
        ? "actif"
        : "inactif"
      : existing.badgeStatus;

    const updates: Partial<typeof accessUsers.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (data.firstName !== undefined) updates.firstName = data.firstName;
    if (data.lastName !== undefined) updates.lastName = data.lastName;
    if (data.phone !== undefined) updates.phone = data.phone;
    if (data.accountType !== undefined) updates.accountType = data.accountType;
    if (data.department !== undefined) updates.department = data.department;
    if (data.site !== undefined) updates.site = data.site;
    if (data.roleId !== undefined) updates.roleId = data.roleId;
    if (data.schedule !== undefined) updates.schedule = data.schedule;
    if (body && "validUntil" in body) {
      updates.validUntil = data.validUntil
        ? new Date(`${data.validUntil.slice(0, 10)}T23:59:59`)
        : null;
    }
    if (data.renewBadge) {
      updates.badgeUid = nextBadgeUid;
      updates.badgeStatus = nextBadgeStatus;
    }

    await db.transaction(async (tx) => {
      await tx.update(accessUsers).set(updates).where(eq(accessUsers.id, id));
      await tx.insert(auditLogs).values({
        action: data.renewBadge ? "BADGE_RENEWED" : "USER_UPDATED",
        severity: data.renewBadge ? "warning" : "info",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "user",
        targetId: id,
        targetLabel: `${updates.firstName ?? existing.firstName} ${updates.lastName ?? existing.lastName} (${nextBadgeUid})`,
        summary: data.renewBadge
          ? `Renouvellement du badge RFID : ${existing.badgeUid} remplacé par ${nextBadgeUid}.`
          : "Mise à jour des informations administratives de la fiche.",
        metadata: data.renewBadge
          ? { ancienBadge: existing.badgeUid, nouveauBadge: nextBadgeUid }
          : { champsModifies: Object.keys(updates).filter((k) => k !== "updatedAt") },
        ipAddress: extractClientIp(req),
      });
    });

    const user = await getUserById(id);
    return NextResponse.json({
      user,
      message: data.renewBadge
        ? `Nouveau badge ${nextBadgeUid} émis. L'ancien badge ${existing.badgeUid} n'est plus reconnu.`
        : "Fiche utilisateur mise à jour avec succès.",
    });
  } catch (err) {
    if (extractPgErrorCode(err) === "23505") {
      return NextResponse.json({ error: "Conflit sur un identifiant unique." }, { status: 409 });
    }
    console.error("PATCH /api/users/[id] error:", err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de l'utilisateur." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = await requireSuperAdmin(req);
  if ("response" in auth) return auth.response;
  const { operator } = auth;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Identifiant utilisateur invalide." }, { status: 400 });
  }

  try {
    const [existing] = await db
      .select()
      .from(accessUsers)
      .where(eq(accessUsers.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    await db.transaction(async (tx) => {
      await tx.delete(accessUsers).where(eq(accessUsers.id, id));
      await tx.insert(auditLogs).values({
        action: "USER_DELETED",
        severity: "critical",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "user",
        targetId: null,
        targetLabel: `${existing.firstName} ${existing.lastName} (${existing.badgeUid})`,
        summary: `Suppression définitive de la fiche utilisateur (${existing.email}).`,
        metadata: { ancienStatut: existing.status, email: existing.email },
        ipAddress: extractClientIp(req),
      });
    });

    return NextResponse.json({
      ok: true,
      message: `La fiche de ${existing.firstName} ${existing.lastName} a été supprimée.`,
    });
  } catch (err) {
    console.error("DELETE /api/users/[id] error:", err);
    return NextResponse.json(
      { error: "Erreur lors de la suppression de l'utilisateur." },
      { status: 500 }
    );
  }
}
