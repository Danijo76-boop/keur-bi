import { describe, expect, it } from "vitest";
import { fusionnerParametres, PARAMETRES_DEFAUT } from "@/lib/parametres-communs";

describe("paramètres de la plateforme", () => {
  it("les fonctions à faire valider sont éteintes par défaut", () => {
    const { flags } = PARAMETRES_DEFAUT;
    expect([flags.simulateursCredit, flags.fraisAchat, flags.badgeTF, flags.commission]).toEqual([false, false, false, false]);
  });

  it("ne garde que les champs connus, du bon type", () => {
    const p = fusionnerParametres({
      tauxCommission: 3,
      prixBoost: "gratuit",
      scoreMin: -5,
      docsAcheteur: "CNI",
      inconnu: "x",
      flags: { badgeTF: true, carte: "oui", piratage: true },
    });
    expect(p.tauxCommission).toBe(3);
    expect(p.prixBoost).toBe(PARAMETRES_DEFAUT.prixBoost);
    expect(p.scoreMin).toBe(PARAMETRES_DEFAUT.scoreMin);
    expect(p.docsAcheteur).toBe("CNI");
    expect("inconnu" in p).toBe(false);
    expect(p.flags.badgeTF).toBe(true);
    expect(p.flags.carte).toBe(PARAMETRES_DEFAUT.flags.carte);
    expect("piratage" in p.flags).toBe(false);
  });

  it("revient aux valeurs par défaut sans rien d'enregistré", () => {
    expect(fusionnerParametres(null)).toEqual(PARAMETRES_DEFAUT);
  });
});
