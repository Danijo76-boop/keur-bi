"use client";
import { useLangue } from "@/lib/i18n/client";
import { estLocation, formatFCFA, formatPrix, type Bien } from "@/lib/mock-data";

// Prix affiché d'une annonce, « / mois » traduit pour une location.
export function usePrixAffiche() {
  const { t } = useLangue();
  return (b: Pick<Bien, "prix" | "transaction">) => (estLocation(b) ? t("{prix} / mois", { prix: formatFCFA(b.prix) }) : formatPrix(b.prix));
}

// <bdi> isole le montant : en arabe (de droite à gauche), « 300 000 FCFA » ne s'affiche pas à l'envers.
export default function Prix({ bien }: { bien: Pick<Bien, "prix" | "transaction"> }) {
  return <bdi>{usePrixAffiche()(bien)}</bdi>;
}
