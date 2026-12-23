import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./pages/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // Charte « clair & corail » : « navy » reste le nom de la couleur principale dans le code (des centaines
        // d'usages) ; c'est le corail des boutons et des liens. « navy-dark » est le bleu nuit des titres et des bandeaux.
        navy: { DEFAULT: "#E8492B", dark: "#0F2B3D", light: "#FF5A3C" },
        // Corail vif : boutons d'action, logo, sur-titres. Corail foncé : texte corail sur fond clair (lisibilité 5 : 1).
        gold: { DEFAULT: "#FF5A3C", light: "#FF7A61", dark: "#C23A1C" },
        // Bleu des liens, assombri pour être lisible sur fond blanc (5,7 : 1).
        blue: { DEFAULT: "#1F6F8B" },
        green: { DEFAULT: "#1A5E20", light: "#27AE60" },
        // Un seul rouge : alertes, erreurs, bouton PDF.
        red: { DEFAULT: "#B42318" },
      },
      // Textes secondaires : le gris 400 de Tailwind est trop pâle (2,5 : 1). Remplacé partout par un gris lisible (5,8 : 1).
      textColor: {
        gray: { 400: "#5F6673" },
      },
      // Trois niveaux d'ombre, nommés par rôle (charte graphique).
      boxShadow: {
        carte: "0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px -12px rgba(0, 0, 0, 0.12)",
        eleve: "0 2px 4px rgba(0, 0, 0, 0.05), 0 20px 40px -16px rgba(0, 0, 0, 0.25)",
        flottant: "0 20px 40px -16px rgba(0, 0, 0, 0.45)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
