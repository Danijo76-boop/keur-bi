import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/serveur/db";
import { enregistrerParametresServeur, lireJournalReglages, lireParametresServeur } from "@/lib/serveur/parametres";
import { baseDisponible } from "../outils/base";

describe.skipIf(!baseDisponible)("paramètres enregistrés en base, communs à tous", () => {
  afterAll(async () => {
    await db.reglage.deleteMany({ where: { cle: "parametres" } });
    await db.journalReglages.deleteMany({ where: { auteur: "Test intégration" } });
  });

  it("une modification de l'administrateur est relue par tous, et tracée", async () => {
    const avant = await lireParametresServeur();
    await enregistrerParametresServeur({ ...avant, flags: { ...avant.flags, simulateursCredit: true } }, "Test intégration", ["Simulateurs de crédit"]);
    expect((await lireParametresServeur()).flags.simulateursCredit).toBe(true);
    const journal = await lireJournalReglages();
    expect(journal[0]).toMatchObject({ auteur: "Test intégration", detail: "Simulateurs de crédit" });
  });
});
