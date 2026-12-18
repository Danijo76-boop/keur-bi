"use client";
import { useState } from "react";
import { Eye, EyeOff, Lock } from "@/components/icones";
import { useLangue } from "@/lib/i18n/client";

// Champ de mot de passe avec un œil pour afficher ou masquer ce qui a été tapé.
// Le mot de passe redevient masqué à chaque nouvel affichage du champ.
export default function ChampMotDePasse({
  valeur,
  onChange,
  placeholder,
  autoComplete,
}: {
  valeur: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: "current-password" | "new-password";
}) {
  const { t } = useLangue();
  const [visible, setVisible] = useState(false);
  const libelle = visible ? t("Masquer le mot de passe") : t("Afficher le mot de passe");
  return (
    <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-2 focus-within:border-navy">
      <Lock size={16} className="text-gray-400 shrink-0" />
      <input
        type={visible ? "text" : "password"}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="w-full text-sm outline-none bg-transparent"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={libelle}
        aria-pressed={visible}
        title={libelle}
        className="shrink-0 -my-1 -me-1 p-1 rounded text-gray-400 hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
