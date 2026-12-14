import "server-only";
import { Prisma } from "@prisma/client";
import { fusionnerParametres, type Parametres } from "@/lib/parametres-communs";
import { db } from "./db";

/* ── Paramètres de la plateforme, enregistrés en base ──
   Une seule ligne (Reglage « parametres ») lue par tous les visiteurs ; chaque modification est tracée
   dans JournalReglages (qui, quand, quels champs). */

const CLE = "parametres";

export async function lireParametresServeur(): Promise<Parametres> {
  const r = await db.reglage.findUnique({ where: { cle: CLE } });
  return fusionnerParametres(r?.valeur);
}

// Copie gardée une minute en mémoire, pour les contrôles faits à chaque requête (délai d'inactivité des sessions).
let enCache: { valeur: Parametres; expire: number } | null = null;
export async function parametresEnCache(): Promise<Parametres> {
  if (enCache && enCache.expire > Date.now()) return enCache.valeur;
  const valeur = await lireParametresServeur();
  enCache = { valeur, expire: Date.now() + 60_000 };
  return valeur;
}

export async function enregistrerParametresServeur(brut: unknown, auteur: string, champs: string[]): Promise<Parametres> {
  const parametres = fusionnerParametres(brut);
  const valeur = parametres as unknown as Prisma.InputJsonValue;
  await db.$transaction([
    db.reglage.upsert({ where: { cle: CLE }, update: { valeur }, create: { cle: CLE, valeur } }),
    db.journalReglages.create({ data: { auteur, detail: champs.join(", ").slice(0, 1000) || "Paramètres enregistrés" } }),
  ]);
  enCache = null;
  return parametres;
}

export async function lireJournalReglages() {
  const lignes = await db.journalReglages.findMany({ orderBy: { date: "desc" }, take: 100 });
  return lignes.map((l) => ({ id: l.id, date: l.date.toISOString(), auteur: l.auteur, detail: l.detail }));
}
