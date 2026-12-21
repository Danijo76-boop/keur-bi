import { NextResponse, after } from "next/server";
import { headers } from "next/headers";
import { db } from "@/lib/serveur/db";
import { adresseClient, compteCourant, emailValide, memeOrigine, normaliserEmail } from "@/lib/serveur/auth";
import { decrireAppareil } from "@/lib/serveur/alertes-securite";
import { nouvelleReference, notifierIncident } from "@/lib/serveur/incidents";
import { avecJournal, log } from "@/lib/serveur/journal";
import { freiner, LIMITES, lireJson } from "@/lib/serveur/securite";
import { categorieValide, DESCRIPTION_MAX, DESCRIPTION_MIN } from "@/lib/incidents";

export const dynamic = "force-dynamic";

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status });

// POST /api/incidents  { categorie, description, page?, nom?, email? }
// Ouvert à tous : un compte connecté est identifié automatiquement ; un visiteur donne son nom et son email.
async function post(requete: Request) {
  if (!(await memeOrigine())) return refus("Requête refusée.", 403);
  try {
    const moi = await compteCourant();
    const ip = await adresseClient();
    const cle = moi ? `incident:${moi.id}` : ip ? `incident:ip:${ip}` : "incident:anonyme";
    if (await freiner(cle, LIMITES.incident)) return refus("Vous avez déjà envoyé plusieurs signalements. Réessayez dans une heure.", 429);

    const corps = await lireJson(requete, 20_000);
    if (!categorieValide(corps?.categorie)) return refus("Choisissez le type de problème.", 400);
    const description = typeof corps?.description === "string" ? corps.description.trim() : "";
    if (description.length < DESCRIPTION_MIN) return refus("Décrivez le problème en quelques mots de plus.", 400);
    if (description.length > DESCRIPTION_MAX) return refus("Votre description est trop longue (3 000 caractères au maximum).", 400);
    // Seulement un chemin du site (« /annonces/12 »), jamais une adresse extérieure :
    // « //pirate.example » ou « /\pirate.example » mèneraient l'équipe vers un autre site.
    const page = typeof corps?.page === "string" && /^\/(?![/\\])[^\s\\]{0,299}$/.test(corps.page) ? corps.page : null;

    let nom = moi?.nom ?? "";
    let email = moi?.email ?? "";
    if (!moi) {
      nom = typeof corps?.nom === "string" ? corps.nom.trim().slice(0, 100) : "";
      email = typeof corps?.email === "string" ? normaliserEmail(corps.email) : "";
      if (nom.length < 2) return refus("Indiquez votre nom.", 400);
      if (!emailValide(email)) return refus("Indiquez une adresse email valide pour recevoir notre réponse.", 400);
    }

    const appareil = decrireAppareil((await headers()).get("user-agent") ?? "");
    const incident = await db.incident.create({
      data: { reference: nouvelleReference(), categorie: corps.categorie as string, description, page, appareil, nom, email, utilisateurId: moi?.id },
    });
    log.info("Incident déclaré", { reference: incident.reference, categorie: incident.categorie, connecte: !!moi });

    // Emails après la réponse : la personne n'attend pas, et un échec d'envoi n'empêche pas l'enregistrement.
    after(async () => {
      const r = await notifierIncident({ ...incident, connecte: !!moi });
      if (!r.equipe.ok) log.warn("Incident : email à l'équipe non envoyé", { reference: incident.reference, raison: r.equipe.raison });
    });
    return NextResponse.json({ reference: incident.reference }, { status: 201 });
  } catch (e) {
    log.erreur("POST /api/incidents", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

export const POST = avecJournal("POST /api/incidents", post);
