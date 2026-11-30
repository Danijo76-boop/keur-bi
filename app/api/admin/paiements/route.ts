import { NextResponse } from "next/server";
import { db } from "@/lib/serveur/db";
import { exigerRole } from "@/lib/serveur/auth";
import { avecJournal, log } from "@/lib/serveur/journal";

// GET /api/admin/paiements : derniers paiements en ligne (Wave) et total encaissé. Réservé aux administrateurs.
async function get() {
  if (!(await exigerRole("admin"))) return NextResponse.json({ erreur: "Réservé aux administrateurs." }, { status: 403 });
  try {
    const [paiements, total] = await Promise.all([
      db.paiementEnLigne.findMany({
        orderBy: { creeLe: "desc" },
        take: 100,
        include: { utilisateur: { select: { nom: true, email: true } }, bien: { select: { titre: true, reference: true } } },
      }),
      db.paiementEnLigne.aggregate({ where: { statut: "paye" }, _sum: { montant: true }, _count: true }),
    ]);
    return NextResponse.json({ paiements, total: total._sum.montant ?? 0, nombre: total._count });
  } catch (e) {
    log.erreur("GET /api/admin/paiements", e);
    return NextResponse.json({ erreur: "Le service est momentanément indisponible." }, { status: 503 });
  }
}

export const GET = avecJournal("GET /api/admin/paiements", get);
