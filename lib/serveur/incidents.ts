import "server-only";
import { randomBytes } from "crypto";
import { db } from "./db";
import { adresseSite, echapper, envoyerEmail } from "./email";
import { libelleCategorie } from "@/lib/incidents";

// « INC-7K2Q9F » : courte, facile à dicter au téléphone, sans caractères ambigus (0/O, 1/I).
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const nouvelleReference = () => "INC-" + Array.from(randomBytes(6), (o) => ALPHABET[o % ALPHABET.length]).join("");

// Destinataires : la variable EMAIL_INCIDENTS (adresses séparées par des virgules), sinon les administrateurs actifs.
export async function destinatairesIncidents(): Promise<string[]> {
  const configures = (process.env.EMAIL_INCIDENTS ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter((a) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a));
  if (configures.length) return configures;
  const admins = await db.utilisateur.findMany({ where: { role: "admin", suspendu: false }, select: { email: true } });
  return admins.map((a) => a.email);
}

type IncidentEmail = {
  reference: string;
  categorie: string;
  description: string;
  page: string | null;
  appareil: string | null;
  nom: string;
  email: string;
  connecte: boolean;
};

const quand = () => new Date().toLocaleString("fr-FR", { timeZone: "Africa/Dakar", dateStyle: "short", timeStyle: "short" });

// Email à l'équipe : tout ce qu'il faut pour traiter l'incident, « Répondre » écrit directement à la personne.
export function emailEquipe(i: IncidentEmail) {
  const categorie = libelleCategorie(i.categorie);
  const lignes: [string, string][] = [
    ["Référence", i.reference],
    ["Catégorie", categorie],
    ["Déclaré par", `${i.nom} <${i.email}>${i.connecte ? " (compte connecté)" : " (visiteur non connecté)"}`],
    ["Date", `${quand()} (heure de Dakar)`],
    ["Page", i.page ? adresseSite() + i.page : "—"],
    ["Appareil", i.appareil ?? "—"],
  ];
  const lien = `${adresseSite()}/admin/incidents`;
  return {
    sujet: `[Incident ${i.reference}] ${categorie}`,
    texte: `${lignes.map(([k, v]) => `${k} : ${v}`).join("\n")}\n\nDescription :\n${i.description}\n\nSuivi : ${lien}`,
    html: `<h2 style="font-family:sans-serif">Nouvel incident déclaré</h2>
<table style="font-family:sans-serif;font-size:14px;border-collapse:collapse">${lignes
      .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666">${k}</td><td style="padding:4px 0"><strong>${echapper(v)}</strong></td></tr>`)
      .join("")}</table>
<p style="font-family:sans-serif;font-size:14px;color:#666;margin-top:16px">Description :</p>
<div style="font-family:sans-serif;font-size:14px;white-space:pre-wrap;background:#f5f5f5;border-radius:8px;padding:12px">${echapper(i.description)}</div>
<p style="font-family:sans-serif;font-size:14px"><a href="${lien}">Suivre les incidents</a> · Répondez à cet email pour écrire directement à ${echapper(i.nom)}.</p>`,
  };
}

// Accusé de réception envoyé à la personne qui a déclaré l'incident.
// Accusé de réception. Pour un visiteur non connecté, l'adresse n'est pas vérifiée : l'email ne reprend alors
// ni son nom ni son message, sinon le formulaire servirait à envoyer un texte choisi par n'importe qui
// (« votre compte est bloqué, cliquez ici… ») à n'importe quelle adresse, au nom de KEUR GUI.
export function emailAccuse(i: Pick<IncidentEmail, "reference" | "categorie" | "description" | "nom" | "connecte">) {
  const sujet = `Votre signalement ${i.reference} a bien été reçu`;
  const salutation = i.connecte ? `Bonjour ${i.nom},` : "Bonjour,";
  const message = i.connecte ? `\n\nVotre message :\n${i.description}` : "";
  const corps = `${salutation}\n\nNous avons bien reçu votre signalement (${libelleCategorie(i.categorie)}). Notre équipe l'examine et revient vers vous rapidement.\nRéférence à rappeler si vous nous contactez : ${i.reference}${message}\n\nSi vous n'avez rien signalé sur KEUR GUI, ignorez simplement cet email.\n\nL'équipe KEUR GUI`;
  return {
    sujet,
    texte: corps,
    html: `<div style="font-family:sans-serif;font-size:14px;white-space:pre-wrap">${echapper(corps)}</div>`,
  };
}

export async function notifierIncident(i: IncidentEmail) {
  const a = await destinatairesIncidents();
  const resultats = await Promise.all([
    a.length ? envoyerEmail({ a, ...emailEquipe(i), repondreA: i.email }) : Promise.resolve({ ok: false as const, raison: "aucun_destinataire" }),
    envoyerEmail({ a: i.email, ...emailAccuse(i) }),
  ]);
  return { equipe: resultats[0], accuse: resultats[1] };
}
