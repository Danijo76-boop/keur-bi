import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { log } from "./journal";

/* ── Wave Business : paiement par lien (Checkout) ──
   Variables : WAVE_API_KEY (clé d'API Wave Business, droits « Checkout »), WAVE_WEBHOOK_SECRET (secret du webhook).
   Principe de sécurité : on ne se fie jamais à ce que renvoie le navigateur ni au contenu d'une notification.
   L'état d'un paiement est toujours relu directement chez Wave avec la clé d'API (lireSessionWave).

   Sans clé, hors production, un paiement simulé permet de tester tout le parcours (aucun argent ne circule).
   En production sans clé, le paiement est indisponible.

   À vérifier sur la documentation Wave au moment de brancher la vraie clé (docs.wave.com n'était pas accessible
   depuis l'environnement de développement) : adresses et noms de champs ci-dessous, format de l'en-tête de signature. */

const API = "https://api.wave.com/v1/checkout/sessions";

export const waveConfigure = () => !!process.env.WAVE_API_KEY;
export const paiementSimule = () => !waveConfigure() && process.env.NODE_ENV !== "production";
export const paiementDisponible = () => waveConfigure() || paiementSimule();

export type SessionWave = { id: string; lien: string };
export type EtatSessionWave = { paye: boolean; termine: boolean; reference: string | null; montant: string | null };

const entetes = () => ({ Authorization: `Bearer ${process.env.WAVE_API_KEY}`, "Content-Type": "application/json" });

export async function creerSessionWave(p: { montant: number; reference: string; retourOk: string; retourErreur: string }): Promise<SessionWave> {
  if (paiementSimule()) return { id: `simule_${p.reference}`, lien: `${new URL(p.retourOk).origin}/paiement/simulation?id=${p.reference}` };
  const r = await fetch(API, {
    method: "POST",
    headers: entetes(),
    body: JSON.stringify({
      amount: String(Math.round(p.montant)),
      currency: "XOF",
      success_url: p.retourOk,
      error_url: p.retourErreur,
      client_reference: p.reference,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) {
    log.warn("Wave : création du paiement refusée", { statut: r.status, reponse: (await r.text()).slice(0, 400) });
    throw new Error(`Wave a refusé la création du paiement (${r.status}).`);
  }
  const d = (await r.json()) as { id?: string; wave_launch_url?: string };
  if (!d.id || !d.wave_launch_url) throw new Error("Réponse de Wave incomplète.");
  return { id: d.id, lien: d.wave_launch_url };
}

// État réel du paiement, lu chez Wave. Seule source de vérité pour accorder un boost, une publication ou un abonnement.
export async function lireSessionWave(id: string): Promise<EtatSessionWave> {
  const r = await fetch(`${API}/${encodeURIComponent(id)}`, { headers: entetes(), signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Wave : lecture du paiement impossible (${r.status}).`);
  const d = (await r.json()) as { payment_status?: string; checkout_status?: string; client_reference?: string; amount?: string };
  return {
    paye: d.payment_status === "succeeded",
    termine: d.checkout_status === "complete" || d.checkout_status === "expired",
    reference: d.client_reference ?? null,
    montant: d.amount ?? null,
  };
}

// Signature d'une notification Wave (en-tête « Wave-Signature : t=<horodatage>,v1=<signature> », HMAC-SHA256 de horodatage + corps).
// Sert de premier filtre ; même signée, une notification ne fait que déclencher une relecture chez Wave.
export function signatureWaveValide(enTete: string | null, corps: string): boolean {
  const secret = process.env.WAVE_WEBHOOK_SECRET;
  if (!secret || !enTete) return false;
  const parties = Object.fromEntries(enTete.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const t = parties.t;
  const signatures = enTete
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));
  if (!t || !signatures.length) return false;
  const attendue = createHmac("sha256", secret)
    .update(t + corps)
    .digest("hex");
  return signatures.some((s) => s.length === attendue.length && timingSafeEqual(Buffer.from(s), Buffer.from(attendue)));
}
