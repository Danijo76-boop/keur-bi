"use client";
import { useLangue } from "@/lib/i18n/client";
import { CheckCircle } from "@/components/icones";
import { Bien } from "@/lib/mock-data";
import { LABELS_TF, useVerificationTF } from "@/lib/tf";
import { useParametres } from "@/lib/parametres";
import { IconeTF } from "@/components/Statut";

const COULEURS = {
  en_verification: "bg-gold text-navy-dark",
  non_verifie: "bg-gray-600 text-white",
  invalide: "bg-red text-white",
};

export default function TFBadge({
  bien,
  size = 11,
  texte = "TF Vérifié",
  className = "bg-green text-white text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1",
}: {
  bien: Bien;
  size?: number;
  texte?: string;
  className?: string;
}) {
  const { t } = useLangue();
  const { statut } = useVerificationTF(bien);
  // Badge suspendu tant que la vérification n'est pas reliée à la Conservation foncière (Administration → Paramètres).
  const actif = useParametres().flags.badgeTF;
  if (!actif) return null;
  if (statut === "verifie") {
    return (
      <span className={className}>
        <CheckCircle size={size} /> {t(texte)}
      </span>
    );
  }
  return (
    <span className={`${COULEURS[statut]} text-xs font-semibold px-2 py-0.5 rounded-full`}>
      <IconeTF statut={statut} herite taille={13} />
      {t(LABELS_TF[statut])}
    </span>
  );
}
