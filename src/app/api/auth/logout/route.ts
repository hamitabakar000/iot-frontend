import { db } from "@/db";
import { adminSessions, auditLogs } from "@/db/schema";
import {
  clearSessionCookies,
  extractClientIp,
  getOperatorFromRequest,
  SESSION_COOKIE,
} from "@/lib/auth";
import { hashSessionToken } from "@/lib/password";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const operator = await getOperatorFromRequest(req);
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
      await db.delete(adminSessions).where(eq(adminSessions.tokenHash, hashSessionToken(token)));
    }
    if (operator) {
      await db.insert(auditLogs).values({
        action: "AUTH_LOGOUT",
        severity: "info",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "session",
        targetId: operator.id,
        targetLabel: operator.fullName,
        summary: "Déconnexion volontaire de la console d'administration.",
        ipAddress: extractClientIp(req),
      });
    }
    const res = NextResponse.json({ ok: true, message: "Vous êtes déconnecté." });
    clearSessionCookies(res, req);
    return res;
  } catch (err) {
    console.error("POST /api/auth/logout error:", err);
    return NextResponse.json({ error: "Erreur lors de la déconnexion." }, { status: 500 });
  }
}
