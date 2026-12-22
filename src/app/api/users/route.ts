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
import {
  getSettings,
  getUserById,
  getUserStatusCounts,
  getUsersWithRelations,
} from "@/lib/queries";
import { createUserSchema, extractPgErrorCode, isValidUuid } from "@/lib/validation";
import { eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") || undefined;
    const site = sp.get("site") || undefined;
    const roleId = sp.get("roleId") || undefined;
    const department = sp.get("department") || undefined;
    const q = sp.get("q") || undefined;

    if (roleId && roleId !== "all" && !isValidUuid(roleId)) {
      return NextResponse.json({ error: "Identifiant de profil invalide." }, { status: 400 });
    }

    const [users, counts] = await Promise.all([
      getUsersWithRelations({ status, site, roleId, department, q }),
      getUserStatusCounts(site),
    ]);

    return NextResponse.json({ users, counts });
  } catch (err) {
    console.error("GET /api/users error:", err);
    return NextResponse.json(
      { error: "Impossible de charger la liste des utilisateurs." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireWriteOperator(req);
  if ("response" in auth) return auth.response;
  const { operator } = auth;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Veuillez corriger les champs signalés.",
          fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const [role] = await db
      .select()
      .from(accessRoles)
      .where(eq(accessRoles.id, data.roleId))
      .limit(1);
    if (!role) {
      return NextResponse.json(
        { error: "Le profil d'accès sélectionné est introuvable." },
        { status: 400 }
      );
    }

    // Check duplicate email upfront for clear French message
    const [existingEmail] = await db
      .select({ id: accessUsers.id })
      .from(accessUsers)
      .where(eq(accessUsers.email, data.email))
      .limit(1);
    if (existingEmail) {
      return NextResponse.json(
        {
          error: `Un utilisateur existe déjà avec l'adresse e-mail « ${data.email} ».`,
          fieldErrors: { email: "Cette adresse e-mail est déjà enregistrée." },
        },
        { status: 409 }
      );
    }

    const badgeUid =
      data.badgeUid && data.badgeUid.length > 0 ? data.badgeUid : generateBadgeUid();

    const [existingBadge] = await db
      .select({ id: accessUsers.id })
      .from(accessUsers)
      .where(eq(accessUsers.badgeUid, badgeUid))
      .limit(1);
    if (existingBadge) {
      return NextResponse.json(
        {
          error: `Le numéro de badge « ${badgeUid} » est déjà attribué à un autre utilisateur.`,
          fieldErrors: { badgeUid: "Ce numéro de badge est déjà utilisé." },
        },
        { status: 409 }
      );
    }

    const uniqueZoneIds = Array.from(new Set(data.zoneIds));
    const selectedZones =
      uniqueZoneIds.length > 0
        ? await db.select().from(accessZones).where(inArray(accessZones.id, uniqueZoneIds))
        : [];

    if (selectedZones.length !== uniqueZoneIds.length) {
      return NextResponse.json(
        { error: "Une ou plusieurs zones sélectionnées sont introuvables." },
        { status: 400 }
      );
    }

    const settings = await getSettings();
    const hasCritical = selectedZones.some((z) => z.securityLevel === "critique");
    const isImmediate = data.activationMode === "autoriser_immediatement";

    if (isImmediate && hasCritical && settings.requireCriticalDoubleCheck && !data.confirmCritical) {
      return NextResponse.json(
        {
          error:
            "Veuillez confirmer l'habilitation de sécurité avant d'autoriser immédiatement une zone critique.",
          fieldErrors: {
            confirmCritical: "Confirmation d'habilitation obligatoire pour les zones critiques.",
          },
        },
        { status: 400 }
      );
    }

    const now = new Date();
    const validFrom = new Date(data.validFrom);
    const validUntil = data.validUntil ? new Date(`${data.validUntil.slice(0, 10)}T23:59:59`) : null;
    const ipAddress = extractClientIp(req);

    const createdId = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(accessUsers)
        .values({
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          accountType: data.accountType,
          department: data.department,
          site: data.site,
          badgeUid,
          badgeStatus: isImmediate ? "actif" : "inactif",
          roleId: data.roleId,
          status: isImmediate ? "autorise" : "en_attente",
          schedule: data.schedule || role.defaultSchedule,
          validFrom,
          validUntil,
          approvalNote: isImmediate ? data.approvalNote?.trim() || null : null,
          authorizedAt: isImmediate ? now : null,
          authorizedBy: isImmediate ? operator.fullName : null,
          inviteSent: data.sendInvite,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: accessUsers.id });

      if (selectedZones.length > 0) {
        await tx.insert(userZoneGrants).values(
          selectedZones.map((z) => ({
            userId: inserted.id,
            zoneId: z.id,
            grantedBy: operator.fullName,
          }))
        );
      }

      await tx.insert(auditLogs).values({
        action: "USER_CREATED",
        severity: isImmediate && hasCritical ? "warning" : isImmediate ? "success" : "info",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "user",
        targetId: inserted.id,
        targetLabel: `${data.firstName} ${data.lastName} (${badgeUid})`,
        summary: isImmediate
          ? `Création et autorisation immédiate (${selectedZones.length} zone(s) activée(s)).`
          : `Création du compte en attente de validation (${data.site}).`,
        reason: isImmediate
          ? data.approvalNote?.trim() || "Autorisation immédiate à la création"
          : "Nouvelle fiche utilisateur",
        metadata: {
          statut: isImmediate ? "autorise" : "en_attente",
          typeCompte: data.accountType,
          profil: role.name,
          zones: selectedZones.map((z) => z.code),
          invitationEnvoyee: data.sendInvite,
        },
        ipAddress,
      });

      return inserted.id;
    });

    const user = await getUserById(createdId);
    const message = isImmediate
      ? `Utilisateur ${data.firstName} ${data.lastName} créé et autorisé (${selectedZones.length} zone(s) activée(s), badge ${badgeUid}).`
      : `Utilisateur ${data.firstName} ${data.lastName} créé avec le badge ${badgeUid} (statut : En attente de validation).`;

    return NextResponse.json({ user, message }, { status: 201 });
  } catch (err) {
    const code = extractPgErrorCode(err);
    if (code === "23505") {
      return NextResponse.json(
        { error: "Un utilisateur existe déjà avec cette adresse e-mail ou ce numéro de badge." },
        { status: 409 }
      );
    }
    console.error("POST /api/users error:", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de la création de l'utilisateur." },
      { status: 500 }
    );
  }
}
