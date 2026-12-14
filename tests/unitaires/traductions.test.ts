import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DICTIONNAIRES, langueValide, traduire } from "@/lib/i18n";
import { LABELS_TF } from "@/lib/tf";
import { LABELS_VENTE } from "@/lib/dossiers";

// Parcourt le code et relève chaque texte entouré de t("…") ou tx("…").
function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return nom === "node_modules" ? [] : fichiers(chemin);
    return /\.tsx?$/.test(nom) ? [chemin] : [];
  });
}

function relever(): Set<string> {
  const textes = new Set<string>();
  const motif = /\btx?\(\s*"((?:[^"\\]|\\.)*)"/g;
  for (const f of [...fichiers("app"), ...fichiers("components"), ...fichiers("lib")]) {
    const source = readFileSync(f, "utf8");
    if (!/useLangue|tServeur|traducteur|\btx\(/.test(source)) continue;
    for (const m of source.matchAll(motif)) textes.add(m[1].replace(/\\"/g, '"'));
  }
  // Libellés de données traduits à l'affichage avec t(variable).
  for (const v of [...Object.values(LABELS_TF), ...Object.values(LABELS_VENTE)]) textes.add(v);
  for (const v of ["terrain", "villa", "appartement", "bureau", "Terrain", "Villa", "Appartement", "Bureau", "Tous", "Tous types"]) textes.add(v);
  return textes;
}

const variables = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("traductions", () => {
  const textes = relever();

  it("relève bien les textes du site", () => {
    expect(textes.size).toBeGreaterThan(300);
  });

  for (const [langue, dico] of Object.entries(DICTIONNAIRES)) {
    it(`chaque texte du site a sa traduction en ${langue}`, () => {
      const manquants = [...textes].filter((t) => !dico[t]?.trim());
      expect(manquants).toEqual([]);
    });

    it(`les variables {…} sont conservées en ${langue}`, () => {
      const fautifs = Object.entries(dico).filter(([fr, trad]) => variables(fr).join() !== variables(trad).join());
      expect(fautifs).toEqual([]);
    });
  }

  it("remplace les variables et retombe sur le français", () => {
    expect(traduire("en", "{n} vues", { n: 12 })).toBe("12 views");
    expect(traduire("ar", "Texte absent du dictionnaire")).toBe("Texte absent du dictionnaire");
    expect(traduire("fr", "{n} vues", { n: 3 })).toBe("3 vues");
  });

  it("une langue inconnue revient au français", () => {
    expect(langueValide("de")).toBe("fr");
    expect(langueValide("wo")).toBe("wo");
  });
});
