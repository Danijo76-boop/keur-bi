import type { TypeIcone } from "@/components/icones";

/* ── Pastille d'icône (charte graphique) ──
   Une icône pleine, en blanc, dans un rond de couleur : le repère visuel des menus et des raccourcis,
   dans l'esprit des grandes applications grand public. Chaque rubrique a sa couleur, toujours la même. */

export type CouleurPastille = "navy" | "bleu" | "or" | "vert" | "rouge" | "gris";

const FONDS: Record<CouleurPastille, string> = {
  // Charte « nuit & orange » : orange plein, orange clair et anthracite ; vert et rouge gardent leur sens (succès, alerte).
  navy: "from-[#FF7A2E] to-[#E8590C]",
  bleu: "from-[#3B3B42] to-[#1E1E22] ring-1 ring-white/10",
  or: "from-[#FFAA6B] to-[#FF6B1A]",
  vert: "from-[#2E9B5E] to-[#1E7B45]",
  rouge: "from-[#D6493C] to-[#B42318]",
  gris: "from-[#7C8494] to-[#5F6673]",
};

export default function Pastille({
  icone: Icone,
  couleur = "navy",
  taille = 36,
  className = "",
}: {
  icone: TypeIcone;
  couleur?: CouleurPastille;
  taille?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-flex items-center justify-center shrink-0 rounded-full bg-gradient-to-br text-white shadow-[0_6px_14px_-8px_rgba(0,0,0,0.6)] ${FONDS[couleur]} ${className}`}
      style={{ width: taille, height: taille }}
    >
      <Icone size={Math.round(taille * 0.52)} />
    </span>
  );
}
