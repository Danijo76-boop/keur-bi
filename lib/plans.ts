/* ── Abonnements : prix mensuels, partagés par la page Tarifs et le serveur (qui calcule ce qui est payé) ──
   Paiement annuel : 12 mois avec 20 % de réduction. */
export type PlanId = "gratuit" | "pro" | "promoteur" | "essentiel" | "pro_notaire";

export const PRIX_PLANS: Record<PlanId, { role: "agence" | "notaire"; nom: string; prix: number }> = {
  gratuit: { role: "agence", nom: "Gratuit", prix: 0 },
  pro: { role: "agence", nom: "Pro", prix: 29000 },
  promoteur: { role: "agence", nom: "Promoteur", prix: 89000 },
  essentiel: { role: "notaire", nom: "Essentiel", prix: 50000 },
  pro_notaire: { role: "notaire", nom: "Pro Notaire", prix: 120000 },
};

export const REMISE_ANNUELLE = 0.2;

export function prixAbonnement(plan: PlanId, mois: 1 | 12): number {
  const mensuel = PRIX_PLANS[plan].prix;
  return mois === 12 ? Math.round(mensuel * 12 * (1 - REMISE_ANNUELLE)) : mensuel;
}
