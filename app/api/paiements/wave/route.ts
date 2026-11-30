import { NextResponse } from "next/server";
import { db } from "@/lib/serveur/db";
import { avecJournal, log } from "@/lib/serveur/journal";
import { confirmerPaiement } from "@/lib/serveur/paiements";
import { signatureWaveValide } from "@/lib/serveur/wave";

// POST /api/paiements/wave : notification envoyée par Wave quand un paiement change d'état (adresse à déclarer
// dans le tableau de bord Wave Business). On n'applique rien sur la seule foi de la notification : elle déclenche
// une relecture du paiement chez Wave avec notre clé d'API.
async function post(requete: Request) {
  const corps = await requete.text();
  if (corps.length > 100_000) return NextResponse.json({ ok: false }, { status: 413 });
  if (!signatureWaveValide(requete.headers.get("wave-signature"), corps))
    log.warn("Wave : notification à signature invalide ou absente (vérification par relecture chez Wave)");
  try {
    const evenement = JSON.parse(corps) as { type?: string; data?: { id?: string; client_reference?: string } };
    const sessionId = evenement.data?.id;
    const reference = evenement.data?.client_reference;
    const paiement = await db.paiementEnLigne.findFirst({
      where: { OR: [...(sessionId ? [{ waveSessionId: sessionId }] : []), ...(reference ? [{ id: reference }] : [])] },
      select: { id: true },
    });
    if (paiement) await confirmerPaiement(paiement.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    log.erreur("POST /api/paiements/wave", e);
    // 500 : Wave renverra la notification plus tard.
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export const POST = avecJournal("POST /api/paiements/wave", post);
