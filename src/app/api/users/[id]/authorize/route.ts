import { db } from "@/db";
import {
  accessRoles,
  accessUsers,
  accessZones,
  auditLogs,
  userZoneGrants,
} from "@/db/schema";
import { extractClientIp, requireWriteOperator } from "@/lib/auth";
import { generateBadgeUid } from "@/lib/constants";
import { getSettings, getUserById } from "@/lib/queries";
import { authorizeUserSchema, isValidUuid } from "@/lib/validation";
import { eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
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
    const parsed = authorizeUserSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Formulaire d'autorisation incomplet.",
          fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (existing.accountType !== "salarie" && !data.validUntil) {
      return NextResponse.json(
        {
          error:
            "Une date d'expiration est obligatoire pour autoriser un compte prestataire, visiteur ou stagiaire.",
          fieldErrors: {
            validUntil: "Date d'expiration obligatoire pour ce type de compte.",
          },
        },
        { status: 400 }
      );
    }

    const [role] = await db
      .select()
      .from(accessRoles)
      .where(eq(accessRoles.id, data.roleId))
      .limit(1);
    if (!role) {
      return NextResponse.json({ error: "Profil d'accès introuvable." }, { status: 400 });
    }

    const uniqueZoneIds = Array.from(new Set(data.zoneIds));
    const selectedZones = await db
      .select()
      .from(accessZones)
      .where(inArray(accessZones.id, uniqueZoneIds));
    if (selectedZones.length !== uniqueZoneIds.length || selectedZones.length === 0) {
      return NextResponse.json(
        { error: "Une ou plusieurs zones sélectionnées sont introuvables." },
        { status: 400 }
      );
    }

    const settings = await getSettings();
    const hasCritical = selectedZones.some((z) => z.securityLevel === "critique");
    if (hasCritical && settings.requireCriticalDoubleCheck && !data.confirmCritical) {
      return NextResponse.json(
        {
          error:
            "Veuillez confirmer avoir vérifié l'habilitation de sécurité pour les zones critiques.",
          fieldErrors: {
            confirmCritical: "Confirmation requise pour toute zone de niveau Critique.",
          },
        },
        { status: 400 }
      );
    }

    const now = new Date();
    const wasBlocked = existing.badgeStatus === "bloque";
    const nextBadgeUid =
      wasBlocked && data.issueNewBadgeIfBlocked ? generateBadgeUid() : existing.badgeUid;
    const validFrom = new Date(data.validFrom);
    const validUntil = data.validUntil
      ? new Date(`${data.validUntil.slice(0, 10)}T23:59:59`)
      : null;

    await db.transaction(async (tx) => {
      await tx
        .update(accessUsers)
        .set({
          roleId: data.roleId,
          status: "autorise",
          badgeUid: nextBadgeUid,
          badgeStatus: "actif",
          schedule: data.schedule,
          validFrom,
          validUntil,
          approvalNote: data.approvalNote,
          authorizedAt: now,
          authorizedBy: operator.fullName,
          revocationReason: null,
          revocationDetails: null,
          revokedAt: null,
          revokedBy: null,
          scheduledRevocationAt: null,
          suspendUntil: null,
          updatedAt: now,
        })
        .where(eq(accessUsers.id, id));

      await tx.delete(userZoneGrants).where(eq(userZoneGrants.userId, id));
      await tx.insert(userZoneGrants).values(
        selectedZones.map((z) => ({
          userId: id,
          zoneId: z.id,
          grantedBy: operator.fullName,
          grantedAt: now,
        }))
      );

      await tx.insert(auditLogs).values({
        action: "USER_AUTHORIZED",
        severity: hasCritical ? "warning" : "success",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "user",
        targetId: id,
        targetLabel: `${existing.firstName} ${existing.lastName} (${nextBadgeUid})`,
        summary: `Accès autorisé : ${selectedZones.length} zone(s) activée(s) · profil ${role.name}${
          wasBlocked && nextBadgeUid !== existing.badgeUid
            ? ` (nouveau badge émis en remplacement de ${existing.badgeUid})`
            : ""
        }.`,
        reason: data.approvalNote,
        metadata: {
          ancienStatut: existing.status,
          nouveauStatut: "autorise",
          profil: role.name,
          plageHoraire: data.schedule,
          zones: selectedZones.map((z) => z.code),
          zoneCritique: hasCritical,
          notificationEnvoyee: data.notifyUser,
          expiration: validUntil ? validUntil.toISOString() : "Permanent",
        },
        ipAddress: extractClientIp(req),
      });
    });

    const user = await getUserById(id);
    const badgeNote =
      wasBlocked && nextBadgeUid !== existing.badgeUid
        ? ` Nouveau badge ${nextBadgeUid} émis.`
        : ` Badge ${nextBadgeUid} actif.`;

    return NextResponse.json({
      user,
      message: `Accès autorisé pour ${existing.firstName} ${existing.lastName} : ${selectedZones.length} zone(s) activée(s).${badgeNote}`,
    });
  } catch (err) {
    console.error("POST /api/users/[id]/authorize error:", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de l'autorisation de l'utilisateur." },
      { status: 500 }
    );
  }
}
