"use client";

// Ouvre un paiement Wave (montant calculé par le serveur) et envoie la personne vers la page de paiement.
export type DemandePaiement =
  { objet: "boost"; bienId: string; jours: 7 | 15 | 30 } | { objet: "publication"; bienId: string } | { objet: "abonnement"; plan: string; mois: 1 | 12 };

export async function payer(demande: DemandePaiement): Promise<{ ok: true } | { ok: false; erreur: string }> {
  try {
    const r = await fetch("/api/paiements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(demande) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.lien) return { ok: false, erreur: d.erreur ?? "Le paiement n'a pas pu être ouvert." };
    window.location.assign(d.lien);
    return { ok: true };
  } catch {
    return { ok: false, erreur: "Connexion impossible. Réessayez." };
  }
}
