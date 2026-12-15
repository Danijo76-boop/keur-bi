import { tx } from "@/lib/i18n";

/* ── Déclaration d'incident ──
   Un client (ou un visiteur) signale un problème sur la plateforme ; l'équipe le reçoit par email
   et le retrouve dans Administration → Incidents. */

export const CATEGORIES_INCIDENT = [
  { id: "technique", libelle: tx("Problème technique (page, bouton, affichage)") },
  { id: "compte", libelle: tx("Connexion ou compte") },
  { id: "paiement", libelle: tx("Paiement ou abonnement") },
  { id: "annonce", libelle: tx("Annonce suspecte ou frauduleuse") },
  { id: "utilisateur", libelle: tx("Comportement d'un utilisateur") },
  { id: "dossier", libelle: tx("Dossier, offre ou visite") },
  { id: "autre", libelle: tx("Autre") },
] as const;

export type CategorieIncident = (typeof CATEGORIES_INCIDENT)[number]["id"];
export type StatutIncident = "nouveau" | "en_cours" | "resolu";

export const STATUTS_INCIDENT: Record<StatutIncident, string> = { nouveau: "Nouveau", en_cours: "En cours", resolu: "Résolu" };

export const DESCRIPTION_MIN = 15;
export const DESCRIPTION_MAX = 3000;

export const categorieValide = (v: unknown): v is CategorieIncident => CATEGORIES_INCIDENT.some((c) => c.id === v);
export const libelleCategorie = (id: string) => CATEGORIES_INCIDENT.find((c) => c.id === id)?.libelle ?? id;
