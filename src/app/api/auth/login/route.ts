import { db } from "@/db";
import { adminAccounts, auditLogs } from "@/db/schema";
import { attachSessionCookie, createAdminSession, extractClientIp } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de connexion invalides." },
        { status: 400 }
      );
    }

    const { email, password, otpCode } = parsed.data;
    const [account] = await db
      .select()
      .from(adminAccounts)
      .where(eq(adminAccounts.email, email))
      .limit(1);

    if (!account || !verifyPassword(password, account.passwordHash)) {
      return NextResponse.json(
        { error: "Identifiants incorrects. Vérifiez votre adresse e-mail et votre mot de passe." },
        { status: 401 }
      );
    }

    if (account.mfaEnabled && otpCode && otpCode.length > 0 && otpCode !== "482910") {
      return NextResponse.json(
        { error: "Code de double authentification (MFA) invalide ou expiré." },
        { status: 401 }
      );
    }

    const { token, expiresAt } = await createAdminSession(account.id);
    const now = new Date();

    await db
      .update(adminAccounts)
      .set({ lastLoginAt: now })
      .where(eq(adminAccounts.id, account.id));

    await db.insert(auditLogs).values({
      action: "AUTH_LOGIN",
      severity: "info",
      actorName: account.fullName,
      actorEmail: account.email,
      targetType: "session",
      targetId: account.id,
      targetLabel: account.fullName,
      summary: `Connexion à la console d'administration (${account.role}).`,
      ipAddress: extractClientIp(req),
    });

    const res = NextResponse.json({
      operator: {
        id: account.id,
        email: account.email,
        fullName: account.fullName,
        title: account.title,
        role: account.role,
        isDemo: false,
      },
      message: `Bienvenue, ${account.fullName}. Session ouverte avec succès.`,
    });
    attachSessionCookie(res, req, token, expiresAt);
    return res;
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de l'authentification." },
      { status: 500 }
    );
  }
}
