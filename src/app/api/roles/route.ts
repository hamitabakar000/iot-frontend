import { db } from "@/db";
import { accessRoles, auditLogs } from "@/db/schema";
import { extractClientIp, requireWriteOperator } from "@/lib/auth";
import { getRolesWithCounts } from "@/lib/queries";
import { createRoleSchema, extractPgErrorCode } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const roles = await getRolesWithCounts();
    return NextResponse.json({ roles });
  } catch (err) {
    console.error("GET /api/roles error:", err);
    return NextResponse.json({ error: "Impossible de charger les profils." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireWriteOperator(req);
  if ("response" in auth) return auth.response;
  const { operator } = auth;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de profil invalides." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const [created] = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(accessRoles)
        .values({
          ...data,
          isSystem: false,
        })
        .returning();

      await tx.insert(auditLogs).values({
        action: "ROLE_CREATED",
        severity: data.maxClearance === "critique" ? "warning" : "info",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "role",
        targetId: rows[0].id,
        targetLabel: `${data.name} (${data.code})`,
        summary: `Création d'un profil d'accès avec ${data.permissions.length} permission(s).`,
        metadata: { habilitationMax: data.maxClearance, permissions: data.permissions },
        ipAddress: extractClientIp(req),
      });

      return rows;
    });

    return NextResponse.json(
      {
        role: { ...created, userCount: 0 },
        message: `Profil « ${created.name} » créé avec succès.`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (extractPgErrorCode(err) === "23505") {
      return NextResponse.json(
        { error: "Un profil existe déjà avec ce code." },
        { status: 409 }
      );
    }
    console.error("POST /api/roles error:", err);
    return NextResponse.json(
      { error: "Erreur lors de la création du profil." },
      { status: 500 }
    );
  }
}
