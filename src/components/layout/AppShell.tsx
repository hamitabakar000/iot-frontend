"use client";

import type { OperatorSession } from "@/lib/auth";
import { ADMIN_ROLE_LABELS, getInitials } from "@/lib/constants";
import {
  DoorClosed,
  Eye,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BrandLogo } from "../ui/BrandLogo";
import { useToast } from "../ui/ToastProvider";

interface AppShellProps {
  operator: OperatorSession | null;
  pendingCount: number;
  children: ReactNode;
}

export function AppShell({ operator, pendingCount, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navGroups = [
    {
      label: "Exploitation",
      items: [
        { href: "/", label: "Tableau de bord", icon: LayoutDashboard },
        {
          href: "/utilisateurs",
          label: "Utilisateurs",
          icon: Users,
          badge: pendingCount > 0 ? String(pendingCount) : undefined,
          badgeTone: "amber" as const,
        },
        { href: "/zones", label: "Zones & accès", icon: DoorClosed },
        { href: "/roles", label: "Rôles & droits", icon: KeyRound },
      ],
    },
    {
      label: "Gouvernance",
      items: [
        { href: "/journal", label: "Journal d'audit", icon: ScrollText },
        { href: "/parametres", label: "Paramètres", icon: Settings },
        {
          href: "/specifications",
          label: "Spécifications",
          icon: FileSpreadsheet,
          badge: "UX",
          badgeTone: "blue" as const,
        },
      ],
    },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        notify({
          variant: "info",
          title: "Session fermée",
          description: "Vous avez été déconnecté de la console Sentinelle.",
        });
        router.push("/connexion");
        router.refresh();
      }
    } finally {
      setLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F172A] text-slate-200">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 focus:outline-none"
        >
          <BrandLogo className="h-8 w-8 shrink-0" />
          <div className="min-w-0 leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-white">
              Sentinelle
            </span>
            <span className="block text-[11px] text-slate-400">Contrôle d&apos;accès</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Fermer le menu"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Navigation principale">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                        active
                          ? "bg-blue-600/20 text-white ring-1 ring-blue-500/30"
                          : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? "text-blue-400" : "text-slate-400 group-hover:text-slate-200"
                          }`}
                          strokeWidth={1.75}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span
                          className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            item.badgeTone === "amber"
                              ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30"
                              : "bg-slate-800 text-slate-300 ring-1 ring-slate-700"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Operator Footer */}
      <div className="border-t border-slate-800/80 p-3">
        {operator ? (
          <div className="rounded-xl bg-slate-900/90 p-3 ring-1 ring-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                {getInitials(
                  operator.fullName.split(" ")[0] || "C",
                  operator.fullName.split(" ")[1] || "L"
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-xs font-semibold text-white">{operator.fullName}</p>
                  {operator.isDemo && (
                    <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                      Démo
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-slate-400">
                  {ADMIN_ROLE_LABELS[operator.role]}
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-800 pt-2.5">
              <Link
                href="/connexion"
                onClick={() => setMobileOpen(false)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-300 whitespace-nowrap hover:bg-slate-800 hover:text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                Changer
              </Link>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-300 whitespace-nowrap hover:bg-slate-800 hover:text-rose-300 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Quitter
              </button>
            </div>
          </div>
        ) : (
          <Link
            href="/connexion"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            <LogIn className="h-4 w-4" />
            Se connecter
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F7F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden bg-[#0F172A] lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir le menu"
              className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" className="flex items-center gap-2">
              <BrandLogo className="h-7 w-7" />
              <span className="text-sm font-semibold text-slate-900">Sentinelle</span>
            </Link>
          </div>
          <Link
            href="/specifications"
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
          >
            Spécifications
          </Link>
        </header>

        {/* Contextual Role / Signed-out Notice */}
        {operator?.role === "auditor" && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <Eye className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  <strong>Mode lecture seule :</strong> connecté en tant qu&apos;Auditeur. Les
                  actions d&apos;ajout, d&apos;autorisation et de révocation sont désactivées.
                </span>
              </span>
              <Link
                href="/connexion"
                className="shrink-0 font-semibold text-amber-900 underline hover:text-amber-700"
              >
                Changer de compte
              </Link>
            </div>
          </div>
        )}

        {!operator && (
          <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-900 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  <strong>Session déconnectée :</strong> connectez-vous pour effectuer des
                  modifications dans la console.
                </span>
              </span>
              <Link
                href="/connexion"
                className="shrink-0 rounded-md bg-rose-700 px-2.5 py-1 font-semibold text-white hover:bg-rose-800"
              >
                Se connecter
              </Link>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
