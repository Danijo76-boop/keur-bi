"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe2 } from "@/components/icones";
import { changerLangue, useLangue } from "@/lib/i18n/client";
import { LANGUES } from "@/lib/i18n";

// Choix de la langue du site. « mobile » : liste complète dans le menu ; sinon petit menu déroulant dans la barre.
export default function ChoixLangue({ mobile = false }: { mobile?: boolean }) {
  const { langue, t } = useLangue();
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => !boite.current?.contains(e.target as Node) && setOuvert(false);
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(false);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);

  if (mobile)
    return (
      <div>
        <div className="flex items-center gap-3 py-1 text-white/85">
          <Globe2 size={20} /> {t("Langue")}
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          {LANGUES.map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code}
              aria-pressed={l.code === langue}
              onClick={() => l.code !== langue && changerLangue(l.code)}
              className={`px-3 py-1.5 rounded-full text-sm border ${l.code === langue ? "bg-gold text-navy-dark border-gold font-semibold" : "border-white/25 text-white/85 hover:bg-white/10"}`}
            >
              {l.nom}
            </button>
          ))}
        </div>
      </div>
    );

  const actuelle = LANGUES.find((l) => l.code === langue) ?? LANGUES[0];
  return (
    <div className="relative" ref={boite}>
      <button
        type="button"
        aria-expanded={ouvert}
        aria-haspopup="true"
        aria-label={t("Langue")}
        onClick={() => setOuvert((o) => !o)}
        className="flex items-center gap-1 text-white/70 hover:text-white p-2 text-xs font-semibold"
      >
        <Globe2 size={18} /> {actuelle.court}
        <ChevronDown size={12} className={`transition-transform ${ouvert ? "rotate-180" : ""}`} />
      </button>
      {ouvert && (
        <div className="absolute end-0 mt-2 w-40 bg-white rounded-2xl shadow-[0_20px_40px_-16px_rgba(27,42,74,0.35)] border border-gray-100 py-1.5 text-sm text-gray-700 z-50 animate-[apparition_0.15s_ease-out]">
          {LANGUES.map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code}
              onClick={() => (l.code === langue ? setOuvert(false) : changerLangue(l.code))}
              className={`w-full text-start px-4 py-2 hover:bg-gray-50 flex items-center justify-between ${l.code === langue ? "font-semibold text-navy" : ""}`}
            >
              {l.nom}
              {l.code === langue && <span className="text-gold">●</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
