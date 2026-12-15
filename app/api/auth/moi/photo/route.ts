import { NextResponse } from "next/server";
import { db } from "@/lib/serveur/db";
import { compteCourant, memeOrigine, versSession } from "@/lib/serveur/auth";
import { enregistrerImage } from "@/lib/serveur/fichiers";
import { avecJournal, log } from "@/lib/serveur/journal";
import { freiner, LIMITES, lireJson } from "@/lib/serveur/securite";

export const dynamic = "force-dynamic";
// La vérification du contenu de la photo peut prendre quelques secondes.
export const maxDuration = 60;

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status });

// Supprime l'ancienne photo de la personne, si elle vient bien de notre stockage et qu'elle en est l'autrice.
async function supprimerAncienne(url: string | null, auteurId: string) {
  const id = url?.match(/^\/api\/fichiers\/([a-z0-9]+\.(?:jpg|png|webp))$/)?.[1];
  if (id) await db.fichier.deleteMany({ where: { id, auteurId } });
}

// POST /api/auth/moi/photo  { dataUrl } : ajoute ou remplace sa photo de profil (tout compte connecté).
async function post(requete: Request) {
  if (!(await memeOrigine())) return refus("Requête refusée.", 403);
  try {
    const moi = await compteCourant();
    if (!moi) return refus("Connexion requise.", 401);
    if (await freiner(`fichier:${moi.id}`, LIMITES.fichier)) return refus("Trop d'envois en peu de temps. Réessayez plus tard.", 429);
    const corps = await lireJson(requete, 7_000_000);
    if (typeof corps?.dataUrl !== "string") return refus("Image manquante.", 400);
    // Même contrôle que les photos d'annonces : format réel, taille, contenu inapproprié.
    const resultat = await enregistrerImage(corps.dataUrl, moi.id);
    if (!resultat.ok) {
      log.info("Photo de profil refusée", { raison: resultat.erreur, motifs: resultat.motifs, auteur: moi.id });
      return refus(resultat.erreur, resultat.motifs?.length ? 422 : 400);
    }
    const maj = await db.utilisateur.update({ where: { id: moi.id }, data: { photo: resultat.url } });
    await supprimerAncienne(moi.photo, moi.id);
    return NextResponse.json({ utilisateur: versSession(maj) }, { status: 201 });
  } catch (e) {
    log.erreur("POST /api/auth/moi/photo", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

// DELETE /api/auth/moi/photo : retire sa photo (l'initiale s'affiche à nouveau).
async function supprimer() {
  if (!(await memeOrigine())) return refus("Requête refusée.", 403);
  try {
    const moi = await compteCourant();
    if (!moi) return refus("Connexion requise.", 401);
    const maj = await db.utilisateur.update({ where: { id: moi.id }, data: { photo: null } });
    await supprimerAncienne(moi.photo, moi.id);
    return NextResponse.json({ utilisateur: versSession(maj) });
  } catch (e) {
    log.erreur("DELETE /api/auth/moi/photo", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

export const POST = avecJournal("POST /api/auth/moi/photo", post);
export const DELETE = avecJournal("DELETE /api/auth/moi/photo", supprimer);
