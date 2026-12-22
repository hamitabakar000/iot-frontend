import { db } from "@/db";
import { accessZones, auditLogs } from "@/db/schema";
import { extractClientIp, requireWriteOperator } from "@/lib/auth";
import { DOOR_MODE_META } from "@/lib/constants";
import { isValidUuid, updateZoneSchema } from "@/lib/validation";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireWriteOperator(req);
  if ("response" in auth) return auth.response;
  const { operator } = auth;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Identifiant de zone invalide." }, { status: 400 });
  }

  try {
    const [existing] = await db
      .select()
      .from(accessZones)
      .where(eq(accessZones.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Zone introuvable." }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = updateZoneSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const { reason, ...rest } = parsed.data;
    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(accessZones)
        .set(rest)
        .where(eq(accessZones.id, id))
        .returning();

      const modeChanged = rest.doorMode && rest.doorMode !== existing.doorMode;
      await tx.insert(auditLogs).values({
        action: "ZONE_UPDATED",
        severity:
          rest.doorMode === "verrouille"
            ? "critical"
            : rest.doorMode === "maintenance"
              ? "warning"
              : "info",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "zone",
        targetId: id,
        targetLabel: `${existing.code} · ${rows[0].name}`,
        summary: modeChanged
          ? `Mode de porte modifié : ${DOOR_MODE_META[existing.doorMode].label} → ${DOOR_MODE_META[rows[0].doorMode].label}.`
          : "Paramètres de la zone mis à jour.",
        reason: reason || null,
        metadata: { avant: existing.doorMode, apres: rows[0].doorMode },
        ipAddress: extractClientIp(req),
      });

      return rows;
    });

    return NextResponse.json({
      zone: updated,
      message: `Zone ${updated.code} passée en mode « ${DOOR_MODE_META[updated.doorMode].label} ».`,
    });
  } catch (err) {
    console.error("PATCH /api/zones/[id] error:", err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de la zone." },
      { status: 500 }
    );
  }
}
