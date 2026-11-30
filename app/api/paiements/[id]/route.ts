import { NextResponse } from "next/server";
import { compteCourant } from "@/lib/serveur/auth";
import { db } from "@/lib/serveur/db";
import { avecJournal, log } from "@/lib/serveur/journal";
import { confirmerPaiement } from "@/lib/serveur/paiements";

// GET /api/paiements/<id> : état d'un paiement de la personne connectée, relu chez Wave au passage.
async function get(_requete: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const moi = await compteCourant();
    if (!moi) return NextResponse.json({ erreur: "Connexion requise." }, { status: 401 });
    const avant = await db.paiementEnLigne.findUnique({ where: { id }, select: { utilisateurId: true } });
    if (!avant || avant.utilisateurId !== moi.id) return NextResponse.json({ erreur: "Paiement introuvable." }, { status: 404 });
    const p = await confirmerPaiement(id).catch((e) => {
      log.warn("Paiement : vérification chez Wave impossible", e);
      return db.paiementEnLigne.findUnique({ where: { id } });
    });
    return NextResponse.json({
      paiement: p && { id: p.id, objet: p.objet, statut: p.statut, montant: p.montant, bienId: p.bienId, plan: p.plan, jours: p.jours },
    });
  } catch (e) {
    log.erreur("GET /api/paiements/[id]", e);
    return NextResponse.json({ erreur: "Le service est momentanément indisponible." }, { status: 503 });
  }
}

export const GET = avecJournal("GET /api/paiements/[id]", get);
