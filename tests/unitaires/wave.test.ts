import { createHmac } from "crypto";
import { afterEach, describe, expect, it } from "vitest";
import { signatureWaveValide } from "@/lib/serveur/wave";
import { prixAbonnement } from "@/lib/plans";

describe("signature des notifications Wave", () => {
  afterEach(() => {
    delete process.env.WAVE_WEBHOOK_SECRET;
  });

  it("accepte une signature correcte et refuse le reste", () => {
    process.env.WAVE_WEBHOOK_SECRET = "secret-de-test";
    const corps = '{"type":"checkout.session.completed","data":{"id":"cos-1"}}';
    const sig = createHmac("sha256", "secret-de-test")
      .update("1700000000" + corps)
      .digest("hex");
    expect(signatureWaveValide(`t=1700000000,v1=${sig}`, corps)).toBe(true);
    expect(signatureWaveValide(`t=1700000000,v1=${sig}`, corps + " ")).toBe(false);
    expect(signatureWaveValide("t=1700000000,v1=00", corps)).toBe(false);
    expect(signatureWaveValide(null, corps)).toBe(false);
  });

  it("sans secret configuré, aucune signature n'est reconnue", () => {
    expect(signatureWaveValide("t=1,v1=abc", "{}")).toBe(false);
  });
});

describe("prix des abonnements", () => {
  it("annuel : 12 mois avec 20 % de réduction", () => {
    expect(prixAbonnement("pro", 1)).toBe(29000);
    expect(prixAbonnement("pro", 12)).toBe(278400);
  });
});
