import { getDashboardData } from "@/lib/queries";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const siteParam = req.nextUrl.searchParams.get("site") || "all";
    const data = await getDashboardData(siteParam);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { error: "Impossible de charger les indicateurs du tableau de bord." },
      { status: 500 }
    );
  }
}
