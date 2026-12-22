import { db } from "@/db";
import { adminAccounts, adminSessions, type AdminRole } from "@/db/schema";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { generateSessionToken, hashSessionToken } from "./password";

export const SESSION_COOKIE = "sentinelle_session";
export const SIGNED_OUT_COOKIE = "sentinelle_signed_out";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface OperatorSession {
  id: string;
  email: string;
  fullName: string;
  title: string;
  role: AdminRole;
  isDemo: boolean;
}

async function lookupSessionByToken(token: string): Promise<OperatorSession | null> {
  if (!token || token.length < 16) return null;
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const rows = await db
    .select({
      id: adminAccounts.id,
      email: adminAccounts.email,
      fullName: adminAccounts.fullName,
      title: adminAccounts.title,
      role: adminAccounts.role,
    })
    .from(adminSessions)
    .innerJoin(adminAccounts, eq(adminSessions.adminId, adminAccounts.id))
    .where(and(eq(adminSessions.tokenHash, tokenHash), gt(adminSessions.expiresAt, now)))
    .limit(1);

  if (!rows[0]) return null;
  return { ...rows[0], isDemo: false };
}

async function getDefaultDemoOperator(): Promise<OperatorSession | null> {
  if (process.env.REQUIRE_AUTH === "true") return null;
  const rows = await db
    .select({
      id: adminAccounts.id,
      email: adminAccounts.email,
      fullName: adminAccounts.fullName,
      title: adminAccounts.title,
      role: adminAccounts.role,
    })
    .from(adminAccounts)
    .where(eq(adminAccounts.email, "camille.laurent@sentinelle-acces.fr"))
    .limit(1);

  if (rows[0]) {
    return { ...rows[0], isDemo: true };
  }
  return null;
}

export async function getOperatorFromRequest(req: NextRequest): Promise<OperatorSession | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    return lookupSessionByToken(token);
  }
  const signedOut = req.cookies.get(SIGNED_OUT_COOKIE)?.value;
  if (signedOut === "1") {
    return null;
  }
  return getDefaultDemoOperator();
}

export async function getOperatorFromCookies(): Promise<OperatorSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    return lookupSessionByToken(token);
  }
  const signedOut = store.get(SIGNED_OUT_COOKIE)?.value;
  if (signedOut === "1") {
    return null;
  }
  return getDefaultDemoOperator();
}

export async function requireWriteOperator(
  req: NextRequest
): Promise<{ operator: OperatorSession } | { response: NextResponse }> {
  const operator = await getOperatorFromRequest(req);
  if (!operator) {
    return {
      response: NextResponse.json(
        {
          error:
            "Session expirée ou déconnectée. Veuillez vous authentifier sur la page de connexion.",
        },
        { status: 401 }
      ),
    };
  }
  if (operator.role === "auditor") {
    return {
      response: NextResponse.json(
        {
          error:
            "Action refusée : le rôle Auditeur dispose uniquement d'un accès en lecture seule.",
        },
        { status: 403 }
      ),
    };
  }
  return { operator };
}

export async function requireSuperAdmin(
  req: NextRequest
): Promise<{ operator: OperatorSession } | { response: NextResponse }> {
  const result = await requireWriteOperator(req);
  if ("response" in result) return result;
  if (result.operator.role !== "super_admin") {
    return {
      response: NextResponse.json(
        {
          error:
            "Action réservée au rôle Super-administrateur (modification des politiques globales ou suppression).",
        },
        { status: 403 }
      ),
    };
  }
  return result;
}

export function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.nextUrl.protocol === "https:";
}

export async function createAdminSession(adminId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(adminSessions).values({
    tokenHash,
    adminId,
    expiresAt,
  });
  return { token, expiresAt };
}

export function attachSessionCookie(
  res: NextResponse,
  req: NextRequest,
  token: string,
  expiresAt: Date
): void {
  const secure = isHttpsRequest(req);
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: expiresAt,
  });
  res.cookies.set(SIGNED_OUT_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
}

export function clearSessionCookies(res: NextResponse, req: NextRequest): void {
  const secure = isHttpsRequest(req);
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(SIGNED_OUT_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

export function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 45);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 45);
  return "10.24.0.12";
}
