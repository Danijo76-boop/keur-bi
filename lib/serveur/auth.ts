import "server-only";
import { createHash, randomBytes } from "crypto";
import { cookies, headers } from "next/headers";
import bcrypt from "bcryptjs";
import type { Role, Utilisateur } from "@prisma/client";
import { PARAMETRES_DEFAUT } from "@/lib/parametres-communs";
import { sessionInactive } from "@/lib/inactivite";
import { db } from "./db";
import { noterUtilisateur } from "./journal";
import { parametresEnCache } from "./parametres";

/* ── Comptes et sessions ──
   Le mot de passe n'est jamais stocké : seule son empreinte bcrypt l'est.
   À la connexion, le navigateur reçoit un jeton aléatoire dans un cookie illisible par JavaScript ;
   la base n'en garde que l'empreinte, si bien qu'une fuite de la base ne permet pas d'ouvrir une session. */

export const COOKIE_SESSION = "keurbi_session";
const DUREE_SESSION_JOURS = 30;
const COUT_BCRYPT = 12;
export { LONGUEUR_MIN_MOT_DE_PASSE } from "./securite";

// Profil donné à toute personne qui s'inscrit seule. Tous les autres profils sont attribués par un administrateur.
export const PROFIL_INSCRIPTION: Role = "acheteur";

export type UtilisateurSession = { id: string; nom: string; email: string; role: Role; photo: string | null };

export const normaliserEmail = (email: string) => email.trim().toLowerCase();
export const emailValide = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;

export const hacherMotDePasse = (motDePasse: string) => bcrypt.hash(motDePasse, COUT_BCRYPT);

// Empreinte factice : comparer contre elle quand le compte n'existe pas évite de révéler, par le temps de réponse, quelles adresses sont inscrites.
const EMPREINTE_FACTICE = bcrypt.hashSync("compte-inexistant", COUT_BCRYPT);

export async function verifierMotDePasse(motDePasse: string, empreinte: string | null | undefined): Promise<boolean> {
  const ok = await bcrypt.compare(motDePasse, empreinte ?? EMPREINTE_FACTICE);
  return ok && !!empreinte;
}

const empreinteJeton = (jeton: string) => createHash("sha256").update(jeton).digest("hex");

export const versSession = (u: Pick<Utilisateur, "id" | "nom" | "email" | "role"> & { photo?: string | null }): UtilisateurSession => ({
  id: u.id,
  nom: u.nom,
  email: u.email,
  role: u.role,
  photo: u.photo ?? null,
});

export async function ouvrirSession(utilisateurId: string) {
  const jeton = randomBytes(32).toString("base64url");
  const expireLe = new Date(Date.now() + DUREE_SESSION_JOURS * 86_400_000);
  await db.$transaction([
    db.session.deleteMany({ where: { utilisateurId, expireLe: { lt: new Date() } } }),
    db.session.create({ data: { jetonHash: empreinteJeton(jeton), utilisateurId, expireLe } }),
    db.utilisateur.update({ where: { id: utilisateurId }, data: { derniereConnexion: new Date() } }),
  ]);
  (await cookies()).set(COOKIE_SESSION, jeton, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expireLe,
  });
}

export async function fermerSession() {
  const pot = await cookies();
  const jeton = pot.get(COOKIE_SESSION)?.value;
  if (jeton) await db.session.deleteMany({ where: { jetonHash: empreinteJeton(jeton) } });
  pot.delete(COOKIE_SESSION);
}

// Compte de la personne connectée, ou null. Une session expirée, restée inactive trop longtemps
// ou un compte suspendu ne donnent accès à rien.
export async function compteCourant(): Promise<Utilisateur | null> {
  const jeton = (await cookies()).get(COOKIE_SESSION)?.value;
  if (!jeton) return null;
  const session = await db.session.findUnique({ where: { jetonHash: empreinteJeton(jeton) }, include: { utilisateur: true } });
  const maintenant = new Date();
  if (!session || session.expireLe < maintenant || session.utilisateur.suspendu) return null;
  const { delaiInactivite } = await parametresEnCache().catch(() => PARAMETRES_DEFAUT);
  if (sessionInactive(session.derniereActivite, maintenant, delaiInactivite)) {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }
  // Activité notée au plus une fois par minute, pour ne pas écrire en base à chaque requête.
  if (maintenant.getTime() - session.derniereActivite.getTime() > 60_000)
    await db.session.updateMany({ where: { id: session.id }, data: { derniereActivite: maintenant } });
  noterUtilisateur(session.utilisateur.id);
  return session.utilisateur;
}

export async function exigerRole(...roles: Role[]): Promise<Utilisateur | null> {
  const compte = await compteCourant();
  return compte && roles.includes(compte.role) ? compte : null;
}

// Les requêtes qui modifient des données doivent venir du site lui-même, pas d'une page tierce.
export async function memeOrigine(): Promise<boolean> {
  const h = await headers();
  // Les navigateurs récents indiquent d'où vient la requête : une requête d'un autre site est refusée d'emblée.
  if (h.get("sec-fetch-site") === "cross-site") return false;
  const origine = h.get("origin");
  if (!origine) return true; // navigation directe ou client non navigateur : le cookie SameSite protège déjà
  try {
    return new URL(origine).host === h.get("host");
  } catch {
    return false;
  }
}

// Adresse du visiteur telle que transmise par l'hébergeur. Absente en local : on ne limite alors que par compte,
// sinon tous les visiteurs partageraient le même compteur.
export async function adresseClient(): Promise<string | undefined> {
  const h = await headers();
  // En-têtes posés par Vercel lui-même d'abord : un visiteur ne peut pas les falsifier pour contourner les limites.
  return h.get("x-vercel-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0].trim() || undefined;
}
