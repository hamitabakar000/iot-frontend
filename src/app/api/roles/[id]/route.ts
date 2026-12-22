import { db } from "@/db";
import { accessRoles, auditLogs } from "@/db/schema";
import { extractClientIp, requireWriteOperator } from "@/lib/auth";
import { isValidUuid, updateRoleSchema } from "@/lib/validation";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireWriteOperator(req);
  if ("response" in auth) return auth.response;
  const { operator } = auth;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Identifiant de profil invalide." }, { status: 400 });
  }

  try {
    const [existing] = await db
      .select()
      .from(accessRoles)
      .where(eq(accessRoles.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Profil introuvable." }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = updateRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(accessRoles)
        .set(parsed.data)
        .where(eq(accessRoles.id, id))
        .returning();

      await tx.insert(auditLogs).values({
        action: "ROLE_UPDATED",
        severity: "info",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "role",
        targetId: id,
        targetLabel: `${rows[0].name} (${rows[0].code})`,
        summary: `Permissions mises à jour (${rows[0].permissions.length} active(s)).`,
        metadata: {
          avant: existing.permissions,
          apres: rows[0].permissions,
        },
        ipAddress: extractClientIp(req),
      });

      return rows;
    });

    return NextResponse.json({
      role: updated,
      message: `Permissions du profil « ${updated.name} » enregistrées.`,
    });
  } catch (err) {
    console.error("PATCH /api/roles/[id] error:", err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du profil." },
      { status: 500 }
    );
  }
}
