import { BrandLogo } from "@/components/ui/BrandLogo";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F7F9] px-4 text-center">
      <BrandLogo className="h-10 w-10" />
      <p className="mt-6 font-mono text-xs font-semibold tracking-wider text-blue-700 uppercase">
        Erreur 404
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
        Page ou ressource introuvable
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        L&apos;élément demandé n&apos;existe pas ou a été supprimé de la console Sentinelle.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link
          href="/"
          className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          Retour au tableau de bord
        </Link>
        <Link
          href="/utilisateurs"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Voir les utilisateurs
        </Link>
      </div>
    </div>
  );
}
