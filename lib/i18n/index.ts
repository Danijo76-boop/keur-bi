/* ── Traduction du site ──
   Le français est la langue de référence : chaque texte s'écrit en français dans le code, entouré de t("…").
   Les dictionnaires (en, wo, ar, es) associent ce texte français à sa traduction ; un texte pas encore traduit
   s'affiche en français. Variables : t("{n} annonces", { n: 12 }).
   La langue choisie est gardée dans un cookie, lu par le serveur pour afficher directement la bonne langue. */
import ar from "./ar";
import en from "./en";
import es from "./es";
import wo from "./wo";

export const LANGUES = [
  { code: "fr", nom: "Français", court: "FR", dir: "ltr", locale: "fr-FR" },
  { code: "en", nom: "English", court: "EN", dir: "ltr", locale: "en-GB" },
  { code: "wo", nom: "Wolof", court: "WO", dir: "ltr", locale: "fr-SN" },
  { code: "ar", nom: "العربية", court: "AR", dir: "rtl", locale: "ar-SN" },
  { code: "es", nom: "Español", court: "ES", dir: "ltr", locale: "es-ES" },
] as const;

export type Langue = (typeof LANGUES)[number]["code"];
export type Variables = Record<string, string | number>;
export type Traduire = (texte: string, variables?: Variables) => string;

export const LANGUE_DEFAUT: Langue = "fr";
export const COOKIE_LANGUE = "keurbi_langue";

export const DICTIONNAIRES: Record<Exclude<Langue, "fr">, Record<string, string>> = { en, wo, ar, es };

export function langueValide(v: string | null | undefined): Langue {
  return LANGUES.some((l) => l.code === v) ? (v as Langue) : LANGUE_DEFAUT;
}

export const infosLangue = (langue: Langue) => LANGUES.find((l) => l.code === langue) ?? LANGUES[0];

export function traduire(langue: Langue, texte: string, variables?: Variables): string {
  const brut = langue === "fr" ? texte : (DICTIONNAIRES[langue][texte] ?? texte);
  if (!variables) return brut;
  return brut.replace(/\{(\w+)\}/g, (m, nom: string) => (nom in variables ? String(variables[nom]) : m));
}

export const traducteur =
  (langue: Langue): Traduire =>
  (texte, variables) =>
    traduire(langue, texte, variables);

// Marque un texte à traduire défini hors d'un composant (listes, menus) ; il est traduit à l'affichage avec t(...).
export const tx = (texte: string) => texte;
