"use client";

import { ArrowLeft, KeyRound, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BrandLogo } from "../ui/BrandLogo";
import { useToast } from "../ui/ToastProvider";

const DEMO_ACCOUNTS = [
  {
    name: "Camille Laurent",
    role: "Super-administrateur",
    email: "camille.laurent@sentinelle-acces.fr",
    scope: "Tous droits + paramètres & suppression",
  },
  {
    name: "Thomas Bernard",
    role: "Responsable sécurité",
    email: "thomas.bernard@sentinelle-acces.fr",
    scope: "Ajout, autorisation, révocation, zones",
  },
  {
    name: "Nadia Khelifi",
    role: "Auditeur (lecture seule)",
    email: "nadia.khelifi@sentinelle-acces.fr",
    scope: "Consultation & export uniquement",
  },
];

export function LoginClient() {
  const router = useRouter();
  const { notify } = useToast();
  const [email, setEmail] = useState("camille.laurent@sentinelle-acces.fr");
  const [password, setPassword] = useState("Sentinelle2026!");
  const [otpCode, setOtpCode] = useState("482910");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, otpCode }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload.error || "Échec de la connexion.");
        return;
      }
      notify({
        variant: "success",
        title: "Connexion réussie",
        description: payload.message,
      });
      router.push("/");
      router.refresh();
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-12">
      {/* Left Architectural Visual */}
      <div className="relative hidden overflow-hidden bg-slate-950 lg:col-span-6 lg:block">
        <Image
          src="/images/campus-opera.jpg"
          alt="Hall sécurisé Paris — Opéra"
          fill
          priority
          sizes="50vw"
          className="object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-slate-950/20" />
        <div className="relative z-10 flex h-full flex-col justify-between p-10 text-white">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-9 w-9" />
            <div>
              <p className="text-base font-semibold tracking-tight">Sentinelle</p>
              <p className="text-xs text-slate-300">Console de contrôle d&apos;accès</p>
            </div>
          </div>
          <div className="max-w-md space-y-3">
            <p className="text-2xl leading-snug font-semibold tracking-tight">
              Gouvernance centralisée des badges, zones sécurisées et habilitations.
            </p>
            <p className="text-sm text-slate-300">
              Chaque création, autorisation et révocation est vérifiée par rôle et inscrite de façon
              horodatée dans le journal d&apos;audit.
            </p>
            <div className="flex items-center gap-4 pt-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Sessions chiffrées HttpOnly
              </span>
              <span>·</span>
              <span>Traçabilité ISO 27001</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour à la console
          </Link>

          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <BrandLogo className="h-8 w-8" />
            <span className="text-base font-semibold text-slate-900">Sentinelle</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Connexion opérateur
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Identifiez-vous pour administrer les accès des sites Paris — Opéra et Lyon — Part-Dieu.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="lg-email" className="mb-1 block text-xs font-medium text-slate-700">
                Adresse e-mail professionnelle
              </label>
              <input
                id="lg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="lg-pass" className="mb-1 block text-xs font-medium text-slate-700">
                Mot de passe
              </label>
              <input
                id="lg-pass"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="lg-otp" className="text-xs font-medium text-slate-700">
                  Code MFA (6 chiffres)
                </label>
                <span className="text-[11px] text-slate-400">Démo : 482910</span>
              </div>
              <input
                id="lg-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="482910"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-widest focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Se connecter
            </button>
          </form>

          {/* Demo account switcher */}
          <div className="mt-8 border-t border-slate-200 pt-6">
            <p className="text-xs font-semibold text-slate-700">
              Comptes de démonstration (mot de passe :{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                Sentinelle2026!
              </code>
              )
            </p>
            <div className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const selected = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword("Sentinelle2026!");
                      setOtpCode("482910");
                      setError(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                      selected
                        ? "border-blue-600 bg-blue-50/60"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{acc.name}</p>
                      <p className="text-[11px] text-slate-500">{acc.scope}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">
                      {acc.role}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
