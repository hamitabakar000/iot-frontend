import { getAccessEvents, getAuditLogs } from "@/lib/queries";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim().toLowerCase();
    const action = sp.get("action") || "all";
    const severityFilter = sp.get("severity") || "all";
    const resultFilter = sp.get("result") || "all";

    const [logs, events] = await Promise.all([getAuditLogs(150), getAccessEvents(150)]);

    const filteredLogs = logs.filter((l) => {
      if (action !== "all" && l.action !== action) return false;
      if (severityFilter !== "all" && l.severity !== severityFilter) return false;
      if (q) {
        const hay = `${l.actorName} ${l.targetLabel} ${l.summary} ${l.reason ?? ""} ${l.ipAddress}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const filteredEvents = events.filter((e) => {
      if (resultFilter !== "all" && e.result !== resultFilter) return false;
      if (q) {
        const hay = `${e.userName} ${e.badgeUid} ${e.zoneCode} ${e.zoneName} ${e.site} ${e.denialReason ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return NextResponse.json({ logs: filteredLogs, events: filteredEvents });
  } catch (err) {
    console.error("GET /api/audit error:", err);
    return NextResponse.json(
      { error: "Impossible de charger le journal d'audit." },
      { status: 500 }
    );
  }
}
