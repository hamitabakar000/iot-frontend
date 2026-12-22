import { db } from "@/db";
import { accessEvents, accessUsers, accessZones, userZoneGrants } from "@/db/schema";
import { requireWriteOperator } from "@/lib/auth";
import { simulateAccessSchema } from "@/lib/validation";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const auth = await requireWriteOperator(req);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json().catch(() => null);
    const parsed = simulateAccessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Paramètres de simulation invalides." },
        { status: 400 }
      );
    }

    const { userId, zoneId, direction } = parsed.data;
    const [[user], [zone]] = await Promise.all([
      db.select().from(accessUsers).where(eq(accessUsers.id, userId)).limit(1),
      db.select().from(accessZones).where(eq(accessZones.id, zoneId)).limit(1),
    ]);

    if (!user || !zone) {
      return NextResponse.json(
        { error: "Utilisateur ou zone introuvable." },
        { status: 404 }
      );
    }

    const now = new Date();
    let denialReason: string | null = null;

    if (zone.doorMode === "verrouille") {
      denialReason = "Porte en verrouillage de sécurité (accès bloqué)";
    } else if (zone.doorMode === "maintenance") {
      denialReason = "Lecteur hors service (zone en maintenance)";
    } else if (user.status === "revoque") {
      denialReason = "Accès révoqué — badge refusé";
    } else if (user.status === "suspendu") {
      denialReason = "Compte temporairement suspendu";
    } else if (user.status === "en_attente") {
      denialReason = "Compte en attente d'autorisation";
    } else if (user.badgeStatus !== "actif") {
      denialReason = `Badge ${user.badgeStatus === "bloque" ? "bloqué" : "inactif"}`;
    } else if (user.validFrom > now) {
      denialReason = "Période de validité non encore démarrée";
    } else if (user.validUntil && user.validUntil < now) {
      denialReason = "Autorisation expirée";
    } else if (user.scheduledRevocationAt && user.scheduledRevocationAt <= now) {
      denialReason = "Révocation programmée arrivée à échéance";
    } else {
      const [grant] = await db
        .select({ id: userZoneGrants.id })
        .from(userZoneGrants)
        .where(and(eq(userZoneGrants.userId, user.id), eq(userZoneGrants.zoneId, zone.id)))
        .limit(1);
      if (!grant) {
        denialReason = `Zone ${zone.code} non autorisée pour ce badge`;
      }
    }

    const result = denialReason ? "refuse" : "accorde";

    const [event] = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(accessEvents)
        .values({
          userId: user.id,
          userName: `${user.firstName} ${user.lastName}`,
          badgeUid: user.badgeUid,
          zoneId: zone.id,
          zoneName: zone.name,
          zoneCode: zone.code,
          site: zone.site,
          direction,
          result,
          denialReason,
          occurredAt: now,
        })
        .returning();

      if (result === "accorde") {
        await tx
          .update(accessUsers)
          .set({ lastAccessAt: now })
          .where(eq(accessUsers.id, user.id));

        const nextOcc =
          direction === "entree"
            ? Math.min(zone.capacity, zone.currentOccupancy + 1)
            : Math.max(0, zone.currentOccupancy - 1);
        await tx
          .update(accessZones)
          .set({ currentOccupancy: nextOcc })
          .where(eq(accessZones.id, zone.id));
      }

      return inserted;
    });

    return NextResponse.json({
      event: { ...event, occurredAt: event.occurredAt.toISOString() },
      granted: result === "accorde",
      message:
        result === "accorde"
          ? `ACCÈS ACCORDÉ — ${user.firstName} ${user.lastName} (${user.badgeUid}) sur ${zone.code}.`
          : `ACCÈS REFUSÉ — ${denialReason}.`,
    });
  } catch (err) {
    console.error("POST /api/access-events/simulate error:", err);
    return NextResponse.json(
      { error: "Erreur lors de la simulation du passage." },
      { status: 500 }
    );
  }
}
