"use client";
import { useLangue } from "@/lib/i18n/client";
import { ReactNode } from "react";
import Link from "next/link";
import { useParametres, type Flags } from "@/lib/parametres";

// Affiche son contenu seulement si la fonction est active (Administration → Paramètres).
export default function SiFonction({ flag, children }: { flag: keyof Flags; children: ReactNode }) {
  return useParametres().flags[flag] ? <>{children}</> : null;
}

// Page entière d'une fonction suspendue : message clair au lieu du contenu.
export function PageSuspendue({ flag, titre, children }: { flag: keyof Flags; titre: string; children: ReactNode }) {
  const { t } = useLangue();
  if (useParametres().flags[flag]) return <>{children}</>;
  return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <h1 className="titre-page mb-2">{titre}</h1>
      <p className="text-gray-500 mb-6">
        {t("Cet outil est momentanément indisponible : nous le faisons valider par des professionnels (notaire, juriste) avant de le remettre en ligne.")}
      </p>
      <Link href="/annonces" className="btn-primary">
        {t("Voir les annonces")}
      </Link>
    </div>
  );
}
