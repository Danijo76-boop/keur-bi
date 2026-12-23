import { NextResponse } from "next/server";
import { compteCourant, memeOrigine } from "@/lib/serveur/auth";
import { enregistrerImage } from "@/lib/serveur/fichiers";
import { avecJournal, log } from "@/lib/serveur/journal";
import { freiner, LIMITES, lireJson } from "@/lib/serveur/securite";

export const maxDuration = 30;

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status });

// POST /api/kyc/pieces  { dataUrl } : envoi d'une pièce du dossier d'identité (recto, verso, selfie, justificatif).
// La pièce est privée : seuls son auteur et l'équipe de vérification peuvent l'ouvrir.
async function post(requete: Request) {
  if (!(await memeOrigine())) return refus("Requête refusée.", 403);
  try {
    const moi = await compteCourant();
    if (!moi) return refus("Connexion requise.", 401);
    if (moi.statutKYC === "verifie") return refus("Votre identité est déjà vérifiée.", 400);
    if (moi.statutKYC === "en_attente") return refus("Votre dossier est déjà en cours de revue.", 400);
    if (await freiner(`piece:${moi.id}`, LIMITES.pieceIdentite)) return refus("Trop d'envois en peu de temps. Réessayez plus tard.", 429);
    const corps = await lireJson(requete, 7_000_000);
    if (typeof corps?.dataUrl !== "string") return refus("Image manquante.", 400);
    const resultat = await enregistrerImage(corps.dataUrl, moi.id, { prive: true });
    if (!resultat.ok) return refus(resultat.erreur, 400);
    log.info("Pièce d'identité enregistrée", { auteur: moi.id });
    return NextResponse.json({ url: resultat.url }, { status: 201 });
  } catch (e) {
    log.erreur("POST /api/kyc/pieces", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

export const POST = avecJournal("POST /api/kyc/pieces", post);
