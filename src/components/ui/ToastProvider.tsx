"use client";

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
}

interface ToastContextValue {
  notify: (toast: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 5500);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        {toasts.map((t) => {
          const styles = {
            success: {
              border: "border-emerald-200",
              icon: <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />,
            },
            error: {
              border: "border-rose-200",
              icon: <XCircle className="h-5 w-5 shrink-0 text-rose-600" />,
            },
            warning: {
              border: "border-amber-200",
              icon: <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />,
            },
            info: {
              border: "border-blue-200",
              icon: <Info className="h-5 w-5 shrink-0 text-blue-600" />,
            },
          }[t.variant];

          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${styles.border} bg-white p-3.5 shadow-lg shadow-slate-900/10 transition-all`}
            >
              <div className="mt-0.5">{styles.icon}</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                    {t.description}
                  </p>
                )}
                {t.href && t.hrefLabel && (
                  <Link
                    href={t.href}
                    onClick={() => dismiss(t.id)}
                    className="mt-1.5 inline-block text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
                  >
                    {t.hrefLabel} →
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Fermer la notification"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast doit être utilisé dans ToastProvider.");
  }
  return ctx;
}
