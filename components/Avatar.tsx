/* eslint-disable @next/next/no-img-element -- photo servie par /api/fichiers, déjà contrôlée et légère */
import clsx from "clsx";

// Couleurs pastel d'arrière-plan avec une initiale foncée, choisies d'après le nom : chacun garde toujours la même.
const TEINTES = [
  "bg-[#fde8d7] text-[#9a3b06]",
  "bg-[#dbeafe] text-[#1e4fa8]",
  "bg-[#dcfce7] text-[#166534]",
  "bg-[#fef3c7] text-[#92400e]",
  "bg-[#ede9fe] text-[#5b21b6]",
  "bg-[#fce7f3] text-[#9d174d]",
];

export function teinte(nom: string) {
  let h = 0;
  for (const c of nom) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TEINTES[h % TEINTES.length];
}

// Photo de profil, ou à défaut l'initiale du nom dans un rond de couleur.
export default function Avatar({ nom, photo, className }: { nom: string; photo?: string | null; className?: string }) {
  const initiale = nom.trim()[0]?.toUpperCase() ?? "?";
  if (photo) return <img src={photo} alt="" className={clsx("rounded-full object-cover shrink-0", className)} />;
  return (
    <span aria-hidden className={clsx("rounded-full font-bold flex items-center justify-center shrink-0 select-none", teinte(nom), className)}>
      {initiale}
    </span>
  );
}
