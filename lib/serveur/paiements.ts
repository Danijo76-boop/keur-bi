import "server-only";
import type { PaiementEnLigne, Plan, Utilisateur } from "@prisma/client";
import { PRIX_PLANS, prixAbonnement } from "@/lib/plans";
import { db } from "./db";
import { log } from "./journal";
import { lireParametresServeur } from "./parametres";
import { creerSessionWave, lireSessionWave, paiementDisponible, paiementSimule } from "./wave";

/* ── Paiements en ligne : booster une annonce, publier au-delà des annonces gratuites, s'abonner ──
   1. creerPaiement : vérifie la demande, calcule le montant à partir des paramètres du serveur, ouvre le paiement Wave.
   2. confirmerPaiement : relit l'état chez Wave ; s'il est payé, applique l'effet une seule fois. */

const JOUR = 86_400_000;
export const DUREES_BOOST = [7, 15, 30] as const;

export type DemandePaiement =
  { objet: "boost"; bienId: string; jours: number } | { objet: "publication"; bienId: string } | { objet: "abonnement"; plan: Plan; mois: 1 | 12 };

type Resultat<T> = { ok: true; valeur: T } | { ok: false; erreur: string; status: number };
const refus = (erreur: string, status = 400): { ok: false; erreur: string; status: number } => ({ ok: false, erreur, status });

export function lireDemande(corps: Record<string, unknown> | null): DemandePaiement | null {
  if (!corps) return null;
  if (corps.objet === "boost" && typeof corps.bienId === "string" && typeof corps.jours === "number")
    return { objet: "boost", bienId: corps.bienId, jours: corps.jours };
  if (corps.objet === "publication" && typeof corps.bienId === "string") return { objet: "publication", bienId: corps.bienId };
  if (corps.objet === "abonnement" && typeof corps.plan === "string" && corps.plan in PRIX_PLANS && (corps.mois === 1 || corps.mois === 12))
    return { objet: "abonnement", plan: corps.plan as Plan, mois: corps.mois };
  return null;
}

export async function creerPaiement(compte: Utilisateur, demande: DemandePaiement, origine: string): Promise<Resultat<{ id: string; lien: string }>> {
  if (!paiementDisponible()) return refus("Le paiement en ligne n'est pas encore disponible.", 503);
  const p = await lireParametresServeur();
  let montant = 0;
  let donnees: Pick<PaiementEnLigne, "objet" | "bienId" | "plan" | "jours">;

  if (demande.objet === "abonnement") {
    if (!p.flags.abonnementsPayants) return refus("Les abonnements ne sont pas encore payables en ligne.", 403);
    const plan = PRIX_PLANS[demande.plan];
    if (plan.prix === 0) return refus("Ce plan est gratuit.");
    if (plan.role !== compte.role) return refus(`Ce plan est réservé aux comptes ${plan.role === "agence" ? "Agence" : "Notaire"}.`, 403);
    montant = prixAbonnement(demande.plan, demande.mois);
    donnees = { objet: "abonnement", bienId: null, plan: demande.plan, jours: demande.mois * 30 };
  } else {
    const bien = await db.bien.findUnique({ where: { id: demande.bienId }, select: { id: true, auteurId: true, depublie: true, enAttentePaiement: true } });
    if (!bien || bien.auteurId !== compte.id) return refus("Annonce introuvable.", 404);
    if (demande.objet === "boost") {
      if (!p.flags.boost) return refus("La mise en avant n'est pas proposée pour le moment.", 403);
      if (bien.depublie) return refus("Remettez l'annonce en ligne avant de la mettre en avant.");
      const prix = { 7: p.prixBoost7, 15: p.prixBoost15, 30: p.prixBoost }[demande.jours as 7 | 15 | 30];
      if (!prix) return refus("Durée de mise en avant inconnue.");
      montant = prix;
      donnees = { objet: "boost", bienId: bien.id, plan: null, jours: demande.jours };
    } else {
      if (!p.flags.publicationPayante) return refus("La publication payante n'est pas proposée pour le moment.", 403);
      if (!bien.enAttentePaiement) return refus("Cette annonce n'attend pas de paiement.");
      montant = p.prixPublication;
      donnees = { objet: "publication", bienId: bien.id, plan: null, jours: null };
    }
  }
  if (!(montant >= 100)) return refus("Montant invalide : vérifiez les tarifs dans les paramètres.", 500);

  const paiement = await db.paiementEnLigne.create({ data: { ...donnees, utilisateurId: compte.id, montant } });
  try {
    const session = await creerSessionWave({
      montant,
      reference: paiement.id,
      retourOk: `${origine}/paiement/retour?id=${paiement.id}`,
      retourErreur: `${origine}/paiement/retour?id=${paiement.id}&erreur=1`,
    });
    await db.paiementEnLigne.update({ where: { id: paiement.id }, data: { waveSessionId: session.id, waveLien: session.lien } });
    log.info("Paiement ouvert", { paiementId: paiement.id, objet: donnees.objet, montant, simule: paiementSimule() });
    return { ok: true, valeur: { id: paiement.id, lien: session.lien } };
  } catch (e) {
    await db.paiementEnLigne.update({ where: { id: paiement.id }, data: { statut: "echoue" } });
    log.warn("Paiement : ouverture impossible", e);
    return refus("Le paiement n'a pas pu être ouvert. Réessayez dans un instant.", 502);
  }
}

// Applique l'effet d'un paiement réglé. La mise à jour conditionnelle (statut en_attente → paye) garantit qu'il ne s'applique qu'une fois.
async function appliquer(paiement: PaiementEnLigne) {
  const maintenant = new Date();
  await db.$transaction(async (tx) => {
    const marque = await tx.paiementEnLigne.updateMany({ where: { id: paiement.id, statut: "en_attente" }, data: { statut: "paye", payeLe: maintenant } });
    if (marque.count === 0) return; // déjà appliqué
    if (paiement.objet === "boost" && paiement.bienId) {
      const bien = await tx.bien.findUnique({ where: { id: paiement.bienId }, select: { boostJusquau: true } });
      const depart = bien?.boostJusquau && bien.boostJusquau > maintenant ? bien.boostJusquau : maintenant;
      await tx.bien.update({ where: { id: paiement.bienId }, data: { boostJusquau: new Date(depart.getTime() + (paiement.jours ?? 0) * JOUR) } });
    } else if (paiement.objet === "publication" && paiement.bienId) {
      await tx.bien.update({ where: { id: paiement.bienId }, data: { depublie: false, enAttentePaiement: false } });
    } else if (paiement.objet === "abonnement" && paiement.plan) {
      const compte = await tx.utilisateur.findUnique({ where: { id: paiement.utilisateurId }, select: { plan: true, planJusquau: true } });
      const prolonge = compte?.plan === paiement.plan && compte.planJusquau && compte.planJusquau > maintenant;
      const depart = prolonge ? compte!.planJusquau! : maintenant;
      await tx.utilisateur.update({
        where: { id: paiement.utilisateurId },
        data: { plan: paiement.plan, planJusquau: new Date(depart.getTime() + (paiement.jours ?? 30) * JOUR) },
      });
    }
  });
  log.audit("Paiement confirmé et appliqué", { paiementId: paiement.id, objet: paiement.objet, montant: paiement.montant });
}

// Relit le paiement chez Wave et l'applique s'il est réglé. Sans danger si appelé plusieurs fois.
export async function confirmerPaiement(id: string): Promise<PaiementEnLigne | null> {
  const paiement = await db.paiementEnLigne.findUnique({ where: { id } });
  if (!paiement || paiement.statut !== "en_attente" || !paiement.waveSessionId || paiementSimule()) return paiement;
  const etat = await lireSessionWave(paiement.waveSessionId);
  if (etat.reference && etat.reference !== paiement.id) {
    log.erreur("Paiement : référence Wave incohérente", { paiementId: paiement.id });
    return paiement;
  }
  if (etat.paye) await appliquer(paiement);
  else if (etat.termine) await db.paiementEnLigne.updateMany({ where: { id, statut: "en_attente" }, data: { statut: "expire" } });
  return db.paiementEnLigne.findUnique({ where: { id } });
}

// Paiement simulé (développement, sans clé Wave) : la page de simulation confirme comme le ferait Wave.
export async function confirmerPaiementSimule(id: string, utilisateurId: string): Promise<boolean> {
  if (!paiementSimule()) return false;
  const paiement = await db.paiementEnLigne.findUnique({ where: { id } });
  if (!paiement || paiement.utilisateurId !== utilisateurId || paiement.statut !== "en_attente") return false;
  await appliquer(paiement);
  return true;
}

// Abonnement payé arrivé à échéance : le compte retombe sur le plan gratuit pour les quotas.
export function planEnVigueur(compte: Pick<Utilisateur, "plan"> & { planJusquau?: Date | null }): Plan | null {
  if (compte.planJusquau && compte.planJusquau < new Date()) return "gratuit";
  return compte.plan;
}
