import { NextResponse } from "next/server";
import { compteCourant, memeOrigine } from "@/lib/serveur/auth";
import { avecJournal } from "@/lib/serveur/journal";
import { confirmerPaiementSimule } from "@/lib/serveur/paiements";
import { lireJson } from "@/lib/serveur/securite";

// POST /api/paiements/simulation  { id } : uniquement hors production et sans clé Wave, pour tester le parcours.
async function post(requete: Request) {
  if (!(await memeOrigine())) return NextResponse.json({ erreur: "Requête refusée." }, { status: 403 });
  const moi = await compteCourant();
  if (!moi) return NextResponse.json({ erreur: "Connexion requise." }, { status: 401 });
  const corps = await lireJson(requete);
  const ok = typeof corps?.id === "string" && (await confirmerPaiementSimule(corps.id, moi.id));
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ erreur: "Simulation indisponible." }, { status: 404 });
}

export const POST = avecJournal("POST /api/paiements/simulation", post);
