import { NextResponse } from "next/server";
import { exigerRole, memeOrigine } from "@/lib/serveur/auth";
import { avecJournal, log } from "@/lib/serveur/journal";
import { enregistrerParametresServeur, lireJournalReglages, lireParametresServeur } from "@/lib/serveur/parametres";
import { lireJson } from "@/lib/serveur/securite";

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status });

// GET /api/parametres : paramètres en vigueur, lus par toutes les pages (fonctions actives, tarifs affichés…).
// Avec ?journal=1, un administrateur reçoit aussi l'historique des modifications.
async function get(requete: Request) {
  try {
    const parametres = await lireParametresServeur();
    const avecJournal = new URL(requete.url).searchParams.get("journal") === "1";
    if (avecJournal && (await exigerRole("admin"))) return NextResponse.json({ parametres, journal: await lireJournalReglages() });
    return NextResponse.json({ parametres });
  } catch (e) {
    log.erreur("GET /api/parametres", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

// PUT /api/parametres  { parametres, champs } : réservé aux administrateurs, s'applique aussitôt à tous.
async function put(requete: Request) {
  if (!(await memeOrigine())) return refus("Requête refusée.", 403);
  const admin = await exigerRole("admin");
  if (!admin) return refus("Réservé aux administrateurs.", 403);
  try {
    const corps = await lireJson(requete, 20_000);
    if (!corps?.parametres) return refus("Demande incomplète.", 400);
    const champs = Array.isArray(corps.champs) ? corps.champs.filter((c): c is string => typeof c === "string").slice(0, 50) : [];
    const parametres = await enregistrerParametresServeur(corps.parametres, admin.nom, champs);
    log.audit("Paramètres de la plateforme modifiés", { par: admin.id, champs });
    return NextResponse.json({ parametres, journal: await lireJournalReglages() });
  } catch (e) {
    log.erreur("PUT /api/parametres", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

export const GET = avecJournal("GET /api/parametres", get);
export const PUT = avecJournal("PUT /api/parametres", put);
