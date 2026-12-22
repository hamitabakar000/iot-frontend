import { db } from "@/db";
import { accessUsers, auditLogs, userZoneGrants } from "@/db/schema";
import { extractClientIp, requireWriteOperator } from "@/lib/auth";
import { formatDateFr, normalizeConfirmKeyword } from "@/lib/constants";
import { getSettings, getUserById } from "@/lib/queries";
import { isValidUuid, revokeUserSchema } from "@/lib/validation";
import { eq } from "drizzle-orm";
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
    const parsed = revokeUserSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Formulaire de révocation incomplet.",
          fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (existing.status === "revoque" && data.mode === "revoque" && data.effect === "immediat") {
      return NextResponse.json(
        { error: "Cet utilisateur est déjà révoqué." },
        { status: 409 }
      );
    }

    const settings = await getSettings();
    const expectedKeyword = data.mode === "suspendu" ? "SUSPENDRE" : "REVOQUER";
    if (settings.requireRevokeKeyword) {
      const typed = normalizeConfirmKeyword(data.confirmationText);
      if (typed !== expectedKeyword) {
        return NextResponse.json(
          {
            error: `Saisissez exactement « ${expectedKeyword} » pour confirmer cette action.`,
            fieldErrors: {
              confirmationText: `Mot-clé attendu : ${expectedKeyword}.`,
            },
          },
          { status: 400 }
        );
      }
    }

    const now = new Date();
    const currentGrants = await db
      .select({ id: userZoneGrants.id })
      .from(userZoneGrants)
      .where(eq(userZoneGrants.userId, id));
    const removedCount = currentGrants.length;

    const isScheduled = data.effect === "programme" && Boolean(data.scheduledAt);
    const scheduledDate = data.scheduledAt ? new Date(data.scheduledAt) : null;
    const suspendUntil = data.suspendUntil
      ? new Date(`${data.suspendUntil.slice(0, 10)}T23:59:59`)
      : null;

    await db.transaction(async (tx) => {
      if (isScheduled && scheduledDate) {
        await tx
          .update(accessUsers)
          .set({
            scheduledRevocationAt: scheduledDate,
            revocationReason: data.reason,
            revocationDetails: data.details,
            updatedAt: now,
          })
          .where(eq(accessUsers.id, id));
      } else if (data.mode === "suspendu") {
        await tx
          .update(accessUsers)
          .set({
            status: "suspendu",
            badgeStatus: data.blockBadge ? "bloque" : "inactif",
            revocationReason: data.reason,
            revocationDetails: data.details,
            revokedAt: now,
            revokedBy: operator.fullName,
            suspendUntil,
            scheduledRevocationAt: null,
            updatedAt: now,
          })
          .where(eq(accessUsers.id, id));
      } else {
        await tx
          .update(accessUsers)
          .set({
            status: "revoque",
            badgeStatus: data.blockBadge ? "bloque" : "inactif",
            revocationReason: data.reason,
            revocationDetails: data.details,
            revokedAt: now,
            revokedBy: operator.fullName,
            suspendUntil: null,
            scheduledRevocationAt: null,
            updatedAt: now,
          })
          .where(eq(accessUsers.id, id));

        await tx.delete(userZoneGrants).where(eq(userZoneGrants.userId, id));
      }

      const action = data.mode === "suspendu" ? "USER_SUSPENDED" : "USER_REVOKED";
      const summary = isScheduled && scheduledDate
        ? `${data.mode === "suspendu" ? "Suspension" : "Révocation"} programmée pour le ${formatDateFr(scheduledDate)}.`
        : data.mode === "suspendu"
          ? `Suspension temporaire immédiate (reprise estimée : ${formatDateFr(suspendUntil)}).`
          : `Révocation immédiate : badge ${data.blockBadge ? "bloqué" : "désactivé"} et ${removedCount} zone(s) retirée(s).`;

      await tx.insert(auditLogs).values({
        action,
        severity: isScheduled || data.mode === "suspendu" ? "warning" : "critical",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "user",
        targetId: id,
        targetLabel: `${existing.firstName} ${existing.lastName} (${existing.badgeUid})`,
        summary,
        reason: `${data.reason} — ${data.details}`,
        metadata: {
          ancienStatut: existing.status,
          mode: data.mode,
          effet: data.effect,
          badgeBloque: data.blockBadge,
          sessionsCoupees: data.revokeSessions,
          partiesNotifiees: data.notifyParties,
          zonesRetirees: !isScheduled && data.mode === "revoque" ? removedCount : 0,
        },
        ipAddress: extractClientIp(req),
      });
    });

    const user = await getUserById(id);
    const message =
      isScheduled && scheduledDate
        ? `${data.mode === "suspendu" ? "Suspension" : "Révocation"} programmée pour ${existing.firstName} ${existing.lastName} le ${formatDateFr(scheduledDate)}.`
        : data.mode === "suspendu"
          ? `Accès suspendu pour ${existing.firstName} ${existing.lastName} jusqu'au ${formatDateFr(suspendUntil)}. Badge ${existing.badgeUid} désactivé.`
          : `Accès révoqué : le badge ${existing.badgeUid} de ${existing.firstName} ${existing.lastName} est ${
              data.blockBadge ? "bloqué" : "inactif"
            }. ${removedCount} autorisation(s) de zone retirée(s).`;

    return NextResponse.json({ user, message });
  } catch (err) {
    console.error("POST /api/users/[id]/revoke error:", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de la révocation de l'utilisateur." },
      { status: 500 }
    );
  }
}
