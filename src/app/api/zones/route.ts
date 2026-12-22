import { db } from "@/db";
import { accessZones, auditLogs } from "@/db/schema";
import { extractClientIp, requireWriteOperator } from "@/lib/auth";
import { getZonesWithCounts } from "@/lib/queries";
import { createZoneSchema, extractPgErrorCode } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const site = req.nextUrl.searchParams.get("site") || undefined;
    const zones = await getZonesWithCounts(site);
    return NextResponse.json({ zones });
  } catch (err) {
    console.error("GET /api/zones error:", err);
    return NextResponse.json({ error: "Impossible de charger les zones." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireWriteOperator(req);
  if ("response" in auth) return auth.response;
  const { operator } = auth;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createZoneSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de zone invalides." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const imageUrl =
      data.securityLevel === "critique"
        ? "/images/zone-datacenter.jpg"
        : data.site.includes("Lyon")
          ? "/images/campus-lyon.jpg"
          : "/images/campus-opera.jpg";

    const [created] = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(accessZones)
        .values({
          ...data,
          doorMode: "normal",
          currentOccupancy: 0,
          imageUrl,
        })
        .returning();

      await tx.insert(auditLogs).values({
        action: "ZONE_CREATED",
        severity: data.securityLevel === "critique" ? "warning" : "info",
        actorName: operator.fullName,
        actorEmail: operator.email,
        targetType: "zone",
        targetId: rows[0].id,
        targetLabel: `${data.code} · ${data.name}`,
        summary: `Nouvelle zone créée sur ${data.site} (niveau ${data.securityLevel}).`,
        metadata: { code: data.code, lecteur: data.readerType, capacite: data.capacity },
        ipAddress: extractClientIp(req),
      });

      return rows;
    });

    return NextResponse.json(
      {
        zone: { ...created, authorizedCount: 0 },
        message: `Zone ${created.code} — ${created.name} ajoutée avec succès.`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (extractPgErrorCode(err) === "23505") {
      return NextResponse.json(
        { error: "Une zone possède déjà ce code unique." },
        { status: 409 }
      );
    }
    console.error("POST /api/zones error:", err);
    return NextResponse.json(
      { error: "Erreur lors de la création de la zone." },
      { status: 500 }
    );
  }
}
