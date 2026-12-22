"use client";

import type { AuditAction } from "@/db/schema";
import { AUDIT_ACTION_LABELS, csvEscape, formatDateTimeFr } from "@/lib/constants";
import type { AccessEventDTO, AuditLogDTO } from "@/lib/types";
import { ChevronDown, ChevronRight, Download, Search } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { SeverityBadge } from "../ui/StatusBadges";

interface AuditClientProps {
  logs: AuditLogDTO[];
  events: AccessEventDTO[];
  initialTab: "admin" | "passages";
}

export function AuditClient({ logs, events, initialTab }: AuditClientProps) {
  const [tab, setTab] = useState<"admin" | "passages">(initialTab);
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== "all" && l.action !== actionFilter) return false;
      if (severityFilter !== "all" && l.severity !== severityFilter) return false;
      if (q) {
        const hay = `${l.actorName} ${l.targetLabel} ${l.summary} ${l.reason ?? ""} ${l.ipAddress}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, query, actionFilter, severityFilter]);

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (resultFilter !== "all" && e.result !== resultFilter) return false;
      if (q) {
        const hay = `${e.userName} ${e.badgeUid} ${e.zoneCode} ${e.zoneName} ${e.site} ${e.denialReason ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, query, resultFilter]);

  function exportCsv() {
    let csv = "";
    if (tab === "admin") {
      const headers = ["Date", "Sévérité", "Action", "Acteur", "Cible", "Résumé", "Motif", "IP"];
      const rows = filteredLogs.map((l) =>
        [
          formatDateTimeFr(l.createdAt),
          l.severity,
          AUDIT_ACTION_LABELS[l.action],
          l.actorName,
          l.targetLabel,
          l.summary,
          l.reason ?? "",
          l.ipAddress,
        ]
          .map(csvEscape)
          .join(";")
      );
      csv = `\uFEFF${headers.map(csvEscape).join(";")}\n${rows.join("\n")}`;
    } else {
      const headers = ["Date", "Utilisateur", "Badge", "Zone", "Site", "Sens", "Résultat", "Motif refus"];
      const rows = filteredEvents.map((e) =>
        [
          formatDateTimeFr(e.occurredAt),
          e.userName,
          e.badgeUid,
          `${e.zoneCode} ${e.zoneName}`,
          e.site,
          e.direction,
          e.result === "accorde" ? "Accordé" : "Refusé",
          e.denialReason ?? "",
        ]
          .map(csvEscape)
          .join(";")
      );
      csv = `\uFEFF${headers.map(csvEscape).join(";")}\n${rows.join("\n")}`;
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sentinelle-${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Journal d&apos;audit & passages
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Traçabilité chronologique en lecture seule des décisions d&apos;administration et des
            événements aux lecteurs (RGPD / ISO 27001).
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shadow-2xs hover:bg-slate-50"
        >
          <Download className="h-4 w-4 text-slate-500" />
          Exporter CSV
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center gap-1 border-b border-slate-200 px-4 pt-2">
          <button
            type="button"
            onClick={() => setTab("admin")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-semibold ${
              tab === "admin"
                ? "border-blue-700 text-blue-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Actions d&apos;administration
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] tabular-nums">
              {logs.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("passages")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-semibold ${
              tab === "passages"
                ? "border-blue-700 text-blue-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Passages aux lecteurs
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] tabular-nums">
              {events.length}
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tab === "admin"
                  ? "Rechercher un acteur, une cible, un motif ou une IP…"
                  : "Rechercher un porteur, un badge, une zone ou un motif de refus…"
              }
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>
          {tab === "admin" ? (
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Type d'action"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
              >
                <option value="all">Toutes les actions</option>
                {(Object.keys(AUDIT_ACTION_LABELS) as AuditAction[]).map((k) => (
                  <option key={k} value={k}>
                    {AUDIT_ACTION_LABELS[k]}
                  </option>
                ))}
              </select>
              <select
                aria-label="Sévérité"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
              >
                <option value="all">Toutes sévérités</option>
                <option value="info">Info</option>
                <option value="success">Validé</option>
                <option value="warning">Vigilance</option>
                <option value="critical">Critique</option>
              </select>
            </div>
          ) : (
            <select
              aria-label="Résultat"
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="all">Tous les résultats</option>
              <option value="accorde">Accordés uniquement</option>
              <option value="refuse">Refusés uniquement</option>
            </select>
          )}
        </div>

        <div className="overflow-x-auto">
          {tab === "admin" ? (
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="w-8 px-3 py-3" />
                  <th className="px-4 py-3">Horodatage</th>
                  <th className="px-4 py-3">Action & niveau</th>
                  <th className="px-4 py-3">Cible & détail</th>
                  <th className="px-4 py-3">Opérateur</th>
                  <th className="px-4 py-3">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                      Aucun événement ne correspond à vos filtres.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((l) => {
                    const open = expandedId === l.id;
                    return (
                      <Fragment key={l.id}>
                        <tr
                          onClick={() => setExpandedId(open ? null : l.id)}
                          className="cursor-pointer hover:bg-slate-50/80"
                        >
                          <td className="px-3 py-3 text-slate-400">
                            {open ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-600 tabular-nums">
                            {formatDateTimeFr(l.createdAt)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <SeverityBadge severity={l.severity} />
                              <span className="font-semibold text-slate-900">
                                {AUDIT_ACTION_LABELS[l.action]}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{l.targetLabel}</p>
                            <p className="mt-0.5 text-slate-600">{l.summary}</p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                            {l.actorName}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] whitespace-nowrap text-slate-500">
                            {l.ipAddress}
                          </td>
                        </tr>
                        {open && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={6} className="px-10 py-3">
                              <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                                <div>
                                  <p className="font-semibold text-slate-700">Motif enregistré</p>
                                  <p className="mt-0.5 text-slate-600">
                                    {l.reason || "Aucun motif supplémentaire."}
                                  </p>
                                  <p className="mt-2 text-[11px] text-slate-400">
                                    Compte opérateur : {l.actorEmail}
                                  </p>
                                </div>
                                <div>
                                  <p className="font-semibold text-slate-700">
                                    Métadonnées d&apos;audit
                                  </p>
                                  <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-700">
                                    {JSON.stringify(l.metadata ?? {}, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-4 py-3">Horodatage</th>
                  <th className="px-4 py-3">Utilisateur & badge</th>
                  <th className="px-4 py-3">Zone / Lecteur</th>
                  <th className="px-4 py-3">Sens</th>
                  <th className="px-4 py-3">Résultat</th>
                  <th className="px-4 py-3">Motif éventuel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.slice(0, 80).map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDateTimeFr(e.occurredAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{e.userName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{e.badgeUid}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">
                        <span className="font-mono text-slate-500">{e.zoneCode}</span> ·{" "}
                        {e.zoneName}
                      </p>
                      <p className="text-[11px] text-slate-400">{e.site}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {e.direction === "entree" ? "Entrée" : "Sortie"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          e.result === "accorde"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {e.result === "accorde" ? "Accordé" : "Refusé"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{e.denialReason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
