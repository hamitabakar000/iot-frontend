import { db } from "@/db";
import { auditLogs, securitySettings } from "@/db/schema";
import { extractClientIp, requireSuperAdmin } from "@/lib/auth";
import { getAdminAccountsSafe, getSettings } from "@/lib/queries";
import { updateSettingsSchema } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [settings, operators] = await Promise.all([
      getSettings(),
      getAdminAccountsSafe(),
    ]);
    return NextResponse.json({ settings, operators });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json(
      { error: "Impossible de charger les paramètres." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if ("response" in auth) return auth.response;
  const { operator } = auth;

  try {
    const body = await req.json().catch(() => null);
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Paramètres invalides." },
        { status: 400 }
      );
    }

    const now = new Date();
    const data = parsed.data;

    await db.transaction(async (tx) => {
      await tx
        .insert(securitySettings)
        .values({
          id: 1,
          ...data,
          updatedAt: now,
          updatedBy: operator.fullName,
        })
        .onConflictDoUpdate({
          target: securitySettings.id,
          set: {
            ...data,
            updatedAt: now,
            updatedBy: operator.fullName,
          },
        });

      await tx.insert(auditLogs).values({
        action: "SETTINGS_UPDATED",
        severity: "warning",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "settings",
        targetId: "1",
        targetLabel: "Politique globale de sécurité",
        summary: "Mise à jour des paramètres globaux de contrôle d'accès et de notification.",
        metadata: {
          doubleControleCritique: data.requireCriticalDoubleCheck,
          motCleRevocation: data.requireRevokeKeyword,
          retentionMois: data.auditRetentionMonths,
          seuilRefus: data.maxFailedAttempts,
        },
        ipAddress: extractClientIp(req),
      });
    });

    const settings = await getSettings();
    return NextResponse.json({
      settings,
      message: "Politiques de sécurité enregistrées et appliquées immédiatement.",
    });
  } catch (err) {
    console.error("PATCH /api/settings error:", err);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement des paramètres." },
      { status: 500 }
    );
  }
}
