import { NextResponse } from "next/server";
import { compteCourant, memeOrigine } from "@/lib/serveur/auth";
import { avecJournal, log } from "@/lib/serveur/journal";
import { creerPaiement, lireDemande } from "@/lib/serveur/paiements";
import { freiner, LIMITES, lireJson } from "@/lib/serveur/securite";

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status });

// POST /api/paiements  { objet: "boost", bienId, jours } | { objet: "publication", bienId } | { objet: "abonnement", plan, mois }
// Ouvre un paiement Wave et renvoie le lien vers lequel envoyer la personne. Le montant est calculé ici, jamais reçu du navigateur.
async function post(requete: Request) {
  if (!(await memeOrigine())) return refus("Requête refusée.", 403);
  try {
    const moi = await compteCourant();
    if (!moi) return refus("Connexion requise.", 401);
    if (await freiner(`paiement:${moi.id}`, LIMITES.publication)) return refus("Trop de paiements ouverts aujourd'hui. Réessayez demain.", 429);
    const demande = lireDemande(await lireJson(requete));
    if (!demande) return refus("Demande incomplète.", 400);
    const r = await creerPaiement(moi, demande, new URL(requete.url).origin);
    if (!r.ok) return refus(r.erreur, r.status);
    return NextResponse.json(r.valeur, { status: 201 });
  } catch (e) {
    log.erreur("POST /api/paiements", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

export const POST = avecJournal("POST /api/paiements", post);
