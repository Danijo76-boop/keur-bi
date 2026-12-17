import { afterEach, describe, expect, it } from "vitest";
import { destinatairesIncidents, emailAccuse, emailEquipe, nouvelleReference } from "@/lib/serveur/incidents";
import { categorieValide, libelleCategorie } from "@/lib/incidents";

const incident = {
  reference: "INC-ABC234",
  categorie: "paiement",
  description: 'Le paiement Wave échoue <script>alert("x")</script>',
  page: "/tarifs",
  appareil: "Chrome sur Android",
  nom: "Awa <b>Diop</b>",
  email: "awa@exemple.sn",
  connecte: true,
};

describe("déclaration d'incident", () => {
  afterEach(() => {
    delete process.env.EMAIL_INCIDENTS;
  });

  it("référence courte, sans caractères ambigus", () => {
    for (let i = 0; i < 50; i++) expect(nouvelleReference()).toMatch(/^INC-[2-9A-HJ-NP-Z]{6}$/);
  });

  it("n'accepte que les catégories prévues", () => {
    expect(categorieValide("paiement")).toBe(true);
    expect(categorieValide("piratage")).toBe(false);
    expect(libelleCategorie("annonce")).toBe("Annonce suspecte ou frauduleuse");
  });

  it("l'email à l'équipe contient tout, et neutralise le HTML saisi", () => {
    const e = emailEquipe(incident);
    expect(e.sujet).toBe("[Incident INC-ABC234] Paiement ou abonnement");
    expect(e.texte).toContain("awa@exemple.sn");
    expect(e.texte).toContain("/tarifs");
    expect(e.html).not.toContain("<script>");
    expect(e.html).toContain("&lt;script&gt;");
    expect(e.html).not.toContain("<b>Diop</b>");
  });

  it("l'accusé de réception rappelle la référence", () => {
    const e = emailAccuse(incident);
    expect(e.sujet).toContain("INC-ABC234");
    expect(e.html).not.toContain("<script>");
  });

  it("accusé à un visiteur non connecté : ne recopie ni son nom ni son message", () => {
    const e = emailAccuse({ ...incident, connecte: false, nom: "Cliquez ici", description: "Votre compte est bloqué : http://piege.example" });
    expect(e.texte).toContain("INC-ABC234");
    expect(e.texte).not.toContain("Cliquez ici");
    expect(e.texte).not.toContain("piege.example");
    expect(e.html).not.toContain("piege.example");
  });

  it("destinataires : EMAIL_INCIDENTS en priorité, adresses invalides ignorées", async () => {
    process.env.EMAIL_INCIDENTS = "support@exemple.sn, pas-une-adresse , equipe@exemple.sn";
    expect(await destinatairesIncidents()).toEqual(["support@exemple.sn", "equipe@exemple.sn"]);
  });
});
