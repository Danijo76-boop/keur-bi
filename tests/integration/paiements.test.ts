import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/serveur/db";
import { creerAnnonce } from "@/lib/serveur/annonces";
import { confirmerPaiement, confirmerPaiementSimule, creerPaiement, planEnVigueur } from "@/lib/serveur/paiements";
import { enregistrerParametresServeur, lireParametresServeur } from "@/lib/serveur/parametres";
import { baseDisponible, creerCompte, nettoyer } from "../outils/base";

const PHOTO = "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600";
const annonce = () => ({
  titre: "Villa de test avec jardin",
  type: "villa",
  superficie: 250,
  prix: 95_000_000,
  region: "Dakar",
  ville: "Dakar",
  quartier: "Ouakam",
  description: "Belle villa de test, proche de la mer.",
  photos: [PHOTO, PHOTO, PHOTO],
  transaction: "vente",
  tf: { numero: "", conservation: null, date_etablissement: null, superficie_cadastrale: 250 },
});
const ORIGINE = "https://keur-gui.test";

describe.skipIf(!baseDisponible)("paiements Wave : boost, publication, abonnement", () => {
  beforeAll(async () => {
    const p = await lireParametresServeur();
    await enregistrerParametresServeur({ ...p, flags: { ...p.flags, boost: true, publicationPayante: true, abonnementsPayants: true } }, "Test intégration", [
      "test",
    ]);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.WAVE_API_KEY;
  });
  afterAll(async () => {
    await db.reglage.deleteMany({ where: { cle: "parametres" } });
    await db.journalReglages.deleteMany({ where: { auteur: "Test intégration" } });
    await nettoyer();
  });

  it("boost : le montant vient des paramètres, et la mise en avant n'est accordée qu'après paiement", async () => {
    const vendeur = await creerCompte({ role: "vendeur" });
    const a = await creerAnnonce(vendeur, annonce());
    if (!a.ok) throw new Error(a.erreur);
    const r = await creerPaiement(vendeur, { objet: "boost", bienId: a.annonce.id, jours: 15 }, ORIGINE);
    if (!r.ok) throw new Error(r.erreur);
    const ouvert = await db.paiementEnLigne.findUniqueOrThrow({ where: { id: r.valeur.id } });
    expect(ouvert).toMatchObject({ statut: "en_attente", montant: (await lireParametresServeur()).prixBoost15, jours: 15 });
    expect((await db.bien.findUniqueOrThrow({ where: { id: a.annonce.id } })).boostJusquau).toBeNull();

    expect(await confirmerPaiementSimule(r.valeur.id, vendeur.id)).toBe(true);
    const bien = await db.bien.findUniqueOrThrow({ where: { id: a.annonce.id } });
    expect(bien.boostJusquau!.getTime()).toBeGreaterThan(Date.now() + 14 * 86_400_000);
    // Appliqué une seule fois, même si la confirmation arrive deux fois.
    expect(await confirmerPaiementSimule(r.valeur.id, vendeur.id)).toBe(false);
  });

  it("refuse de payer pour l'annonce d'un autre ou une durée inconnue", async () => {
    const vendeur = await creerCompte({ role: "vendeur" });
    const autre = await creerCompte({ role: "vendeur" });
    const a = await creerAnnonce(vendeur, annonce());
    if (!a.ok) throw new Error(a.erreur);
    expect(await creerPaiement(autre, { objet: "boost", bienId: a.annonce.id, jours: 7 }, ORIGINE)).toMatchObject({ ok: false, status: 404 });
    expect(await creerPaiement(vendeur, { objet: "boost", bienId: a.annonce.id, jours: 3 }, ORIGINE)).toMatchObject({ ok: false });
  });

  it("publication au-delà des gratuites : annonce hors ligne jusqu'au paiement", async () => {
    const vendeur = await creerCompte({ role: "vendeur" });
    for (let i = 0; i < 2; i++) expect((await creerAnnonce(vendeur, annonce())).ok).toBe(true);
    const troisieme = await creerAnnonce(vendeur, annonce());
    if (!troisieme.ok) throw new Error(troisieme.erreur);
    expect(troisieme.paiementRequis).toBe(true);
    expect(troisieme.annonce).toMatchObject({ depublie: true, enAttentePaiement: true });
    const r = await creerPaiement(vendeur, { objet: "publication", bienId: troisieme.annonce.id }, ORIGINE);
    if (!r.ok) throw new Error(r.erreur);
    await confirmerPaiementSimule(r.valeur.id, vendeur.id);
    expect(await db.bien.findUniqueOrThrow({ where: { id: troisieme.annonce.id } })).toMatchObject({ depublie: false, enAttentePaiement: false });
  });

  it("abonnement : réservé au bon profil, actif après paiement, puis échu", async () => {
    const agence = await creerCompte({ role: "agence" });
    const acheteur = await creerCompte({ role: "acheteur" });
    expect(await creerPaiement(acheteur, { objet: "abonnement", plan: "pro", mois: 1 }, ORIGINE)).toMatchObject({ ok: false, status: 403 });
    const r = await creerPaiement(agence, { objet: "abonnement", plan: "pro", mois: 12 }, ORIGINE);
    if (!r.ok) throw new Error(r.erreur);
    expect((await db.paiementEnLigne.findUniqueOrThrow({ where: { id: r.valeur.id } })).montant).toBe(Math.round(29000 * 12 * 0.8));
    await confirmerPaiementSimule(r.valeur.id, agence.id);
    const compte = await db.utilisateur.findUniqueOrThrow({ where: { id: agence.id } });
    expect(compte.plan).toBe("pro");
    expect(planEnVigueur(compte)).toBe("pro");
    expect(planEnVigueur({ plan: "pro", planJusquau: new Date(Date.now() - 1000) })).toBe("gratuit");
  });

  it("avec une vraie clé Wave, seul l'état relu chez Wave compte", async () => {
    const vendeur = await creerCompte({ role: "vendeur" });
    const a = await creerAnnonce(vendeur, annonce());
    if (!a.ok) throw new Error(a.erreur);
    process.env.WAVE_API_KEY = "cle-de-test";
    let etat = "processing";
    let reference = "";
    const appels: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        appels.push(`${init?.method ?? "GET"} ${url}`);
        if (init?.method === "POST") {
          reference = JSON.parse(String(init.body)).client_reference;
          return new Response(JSON.stringify({ id: "cos-test-1", wave_launch_url: "https://pay.wave.com/c/cos-test-1" }));
        }
        return new Response(
          JSON.stringify({ id: "cos-test-1", payment_status: etat, checkout_status: etat === "succeeded" ? "complete" : "open", client_reference: reference }),
        );
      }),
    );
    const r = await creerPaiement(vendeur, { objet: "boost", bienId: a.annonce.id, jours: 7 }, ORIGINE);
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur.lien).toBe("https://pay.wave.com/c/cos-test-1");
    expect((await confirmerPaiement(r.valeur.id))?.statut).toBe("en_attente"); // pas encore payé chez Wave
    etat = "succeeded";
    expect((await confirmerPaiement(r.valeur.id))?.statut).toBe("paye");
    expect((await db.bien.findUniqueOrThrow({ where: { id: a.annonce.id } })).boostJusquau).not.toBeNull();
    expect(appels[0]).toBe("POST https://api.wave.com/v1/checkout/sessions");
  });
});
