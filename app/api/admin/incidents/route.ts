import { NextResponse } from "next/server";
import { db } from "@/lib/serveur/db";
import { exigerRole, memeOrigine } from "@/lib/serveur/auth";
import { avecJournal, log } from "@/lib/serveur/journal";
import { lireJson } from "@/lib/serveur/securite";

export const dynamic = "force-dynamic";

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status });
const STATUTS = ["nouveau", "en_cours", "resolu"] as const;

// GET /api/admin/incidents : incidents déclarés, à traiter d'abord. Réservé aux administrateurs.
async function get() {
  if (!(await exigerRole("admin"))) return refus("Réservé aux administrateurs.", 403);
  try {
    const incidents = await db.incident.findMany({ orderBy: [{ statut: "asc" }, { creeLe: "desc" }], take: 300 });
    return NextResponse.json({ incidents });
  } catch (e) {
    log.erreur("GET /api/admin/incidents", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

// PATCH /api/admin/incidents  { id, statut } : passe un incident en cours ou résolu.
async function patch(requete: Request) {
  if (!(await memeOrigine())) return refus("Requête refusée.", 403);
  const admin = await exigerRole("admin");
  if (!admin) return refus("Réservé aux administrateurs.", 403);
  try {
    const corps = await lireJson(requete);
    const statut = STATUTS.find((s) => s === corps?.statut);
    if (typeof corps?.id !== "string" || !statut) return refus("Demande incomplète.", 400);
    const incident = await db.incident.update({ where: { id: corps.id }, data: { statut, traiteLe: statut === "nouveau" ? null : new Date() } });
    log.audit("Incident mis à jour", { reference: incident.reference, statut, par: admin.id });
    return NextResponse.json({ incident });
  } catch (e) {
    log.erreur("PATCH /api/admin/incidents", e);
    return refus("Incident introuvable ou service indisponible.", 404);
  }
}

export const GET = avecJournal("GET /api/admin/incidents", get);
export const PATCH = avecJournal("PATCH /api/admin/incidents", patch);
