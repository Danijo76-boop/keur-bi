import { describe, expect, it } from "vitest";
import { delaiInactivite, sessionInactive } from "@/lib/inactivite";
import { fusionnerParametres } from "@/lib/parametres-communs";

const minutes = (n: number) => n * 60_000;

describe("déconnexion après inactivité", () => {
  it("30 minutes par défaut, réglable par l'administrateur", () => {
    expect(fusionnerParametres({}).delaiInactivite).toBe(30);
    expect(fusionnerParametres({ delaiInactivite: 15 }).delaiInactivite).toBe(15);
  });

  it("borne le délai entre 5 minutes et 24 heures ; 0 désactive", () => {
    expect(delaiInactivite(0)).toBe(0);
    expect(delaiInactivite(undefined)).toBe(0);
    expect(delaiInactivite(2)).toBe(5);
    expect(delaiInactivite(45)).toBe(45);
    expect(delaiInactivite(99_999)).toBe(1440);
  });

  it("le serveur ferme la session au-delà du délai et de sa marge, jamais avant", () => {
    const maintenant = new Date("2026-12-14T12:00:00Z");
    const il_y_a = (n: number) => new Date(maintenant.getTime() - minutes(n));
    expect(sessionInactive(il_y_a(10), maintenant, 30)).toBe(false);
    expect(sessionInactive(il_y_a(34), maintenant, 30)).toBe(false); // marge : le navigateur signale l'activité toutes les 2 minutes
    expect(sessionInactive(il_y_a(36), maintenant, 30)).toBe(true);
    expect(sessionInactive(il_y_a(600), maintenant, 0)).toBe(false); // désactivé
  });
});
