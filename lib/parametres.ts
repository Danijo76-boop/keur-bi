"use client";
import { lire, ecrire, useStocke } from "./stockage";
import { popup } from "./popup";

export { fusionnerParametres, PARAMETRES_DEFAUT, SERVICES_IDS } from "./parametres-communs";
export type { Flags, IdService, Parametres } from "./parametres-communs";
import { fusionnerParametres, PARAMETRES_DEFAUT, type Parametres } from "./parametres-communs";

const CLE = "keurbi_parametres";
const CLE_AUDIT = "keurbi_parametres_audit";

export type EntreeAudit = { id: string; date: string; auteur: string; detail: string };

// Copie locale des paramètres du serveur : affichage immédiat, puis remplacée par la version du serveur au chargement.
export function lireParametres(): Parametres {
  return fusionnerParametres(lire<unknown>(CLE, {}));
}

// Récupère les paramètres en vigueur (pour tous) au démarrage de chaque page.
export async function chargerParametres(): Promise<void> {
  try {
    const r = await fetch("/api/parametres", { cache: "no-store" });
    if (!r.ok) return;
    const d = (await r.json()) as { parametres: unknown };
    ecrire(CLE, fusionnerParametres(d.parametres));
  } catch {
    // Serveur injoignable : on garde la dernière copie connue (ou les valeurs par défaut).
  }
}

// Historique des modifications, gardé sur le serveur (administrateurs uniquement).
export async function chargerJournalParametres(): Promise<void> {
  try {
    const r = await fetch("/api/parametres?journal=1", { cache: "no-store" });
    if (!r.ok) return;
    const d = (await r.json()) as { journal?: EntreeAudit[] };
    if (d.journal) ecrire(CLE_AUDIT, d.journal);
  } catch {
    // rien à faire
  }
}

// Enregistre sur le serveur : la modification s'applique aussitôt à tous les visiteurs.
export async function sauvegarderParametres(p: Parametres, champs: string[]): Promise<boolean> {
  try {
    const r = await fetch("/api/parametres", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parametres: p, champs }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      popup.erreur("Paramètres non enregistrés", d.erreur ?? "Réessayez dans un instant.");
      return false;
    }
    ecrire(CLE, fusionnerParametres(d.parametres));
    if (d.journal) ecrire(CLE_AUDIT, d.journal);
    popup.succes("Paramètres enregistrés pour tous les visiteurs", champs.join(", "));
    return true;
  } catch {
    popup.erreur("Paramètres non enregistrés", "Connexion impossible. Réessayez.");
    return false;
  }
}

export function lireAudit(): EntreeAudit[] {
  return lire<EntreeAudit[]>(CLE_AUDIT, []);
}

export function useParametres(): Parametres {
  return useStocke(lireParametres, PARAMETRES_DEFAUT);
}

// Barème cumulatif des honoraires (écran « Frais & Tarifs »).
export const BAREME_HONORAIRES = [
  { jusqua: 10_000_000, taux: 4 },
  { jusqua: 50_000_000, taux: 2.5 },
  { jusqua: 100_000_000, taux: 2 },
  { jusqua: 200_000_000, taux: 1.5 },
  { jusqua: Infinity, taux: 1 },
];

export function honorairesHT(prix: number): number {
  let total = 0;
  let plancher = 0;
  for (const t of BAREME_HONORAIRES) {
    if (prix <= plancher) break;
    total += ((Math.min(prix, t.jusqua) - plancher) * t.taux) / 100;
    plancher = t.jusqua;
  }
  return Math.round(total);
}

export type DetailFrais = {
  droits: number;
  publicite: number;
  honoraires: number;
  tva: number;
  mutation: number;
  totalFrais: number;
  totalAcquisition: number;
  penaliteRetard: number;
};

export function calculerFrais(prix: number, p: Parametres): DetailFrais {
  const droits = Math.round((prix * p.droitsEnregistrement) / 100);
  const publicite = Math.round((prix * p.publiciteFonciere) / 100);
  const honoraires = honorairesHT(prix);
  const tva = Math.round((honoraires * p.tvaHonoraires) / 100);
  const mutation = prix > 0 ? p.fraisMutationTF : 0;
  const totalFrais = droits + publicite + honoraires + tva + mutation;
  return {
    droits,
    publicite,
    honoraires,
    tva,
    mutation,
    totalFrais,
    totalAcquisition: prix + totalFrais,
    penaliteRetard: Math.round((droits * p.penaliteRetard) / 100),
  };
}

// Commission à la charge du vendeur, par tranche autour du taux de référence.
export function tauxCommissionPour(prix: number, p: Parametres): number {
  if (prix < 50_000_000) return p.tauxCommission + 0.5;
  if (prix > 200_000_000) return p.tauxCommission - 0.5;
  return p.tauxCommission;
}

export function commissionVente(prix: number, p: Parametres): number {
  return Math.round((prix * tauxCommissionPour(prix, p)) / 100);
}

// Un service à la carte est proposé si la rubrique est ouverte et le service lui-même activé.
export function serviceActif(p: Parametres, id: string): boolean {
  return p.flags.servicesCarte && (p.services as Record<string, boolean>)[id] === true;
}
