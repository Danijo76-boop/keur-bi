"use client";
import { useEffect, useState } from "react";
import { formatFCFA } from "@/lib/mock-data";

type Ligne = {
  id: string;
  objet: "boost" | "publication" | "abonnement";
  statut: "en_attente" | "paye" | "echoue" | "expire";
  montant: number;
  jours: number | null;
  plan: string | null;
  creeLe: string;
  utilisateur: { nom: string; email: string };
  bien: { titre: string; reference: string } | null;
};

const OBJETS = { boost: "Boost", publication: "Publication", abonnement: "Abonnement" };
const STATUTS = { en_attente: "En attente", paye: "Payé", echoue: "Échoué", expire: "Expiré" };
const COULEURS = { en_attente: "text-gold-dark", paye: "text-green", echoue: "text-red", expire: "text-gray-400" };

// Paiements en ligne reçus par Wave (boost, publication, abonnement), lus sur le serveur.
export default function PaiementsWave() {
  const [donnees, setDonnees] = useState<{ paiements: Ligne[]; total: number; nombre: number } | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => {
    fetch("/api/admin/paiements", { cache: "no-store" })
      .then(async (r) => (r.ok ? setDonnees(await r.json()) : setErreur("Liste indisponible.")))
      .catch(() => setErreur("Liste indisponible."));
  }, []);

  return (
    <section className="card p-5 mb-6" aria-labelledby="titre-paiements">
      <div className="flex items-baseline justify-between gap-3 flex-wrap mb-3">
        <h2 id="titre-paiements" className="font-bold text-gray-900">
          Paiements Wave
        </h2>
        {donnees && (
          <span className="text-sm text-gray-600">
            Encaissé : <strong className="text-navy">{formatFCFA(donnees.total)}</strong> ({donnees.nombre} paiement{donnees.nombre > 1 ? "s" : ""})
          </span>
        )}
      </div>
      {erreur && <p className="text-sm text-red">{erreur}</p>}
      {donnees && donnees.paiements.length === 0 && <p className="text-sm text-gray-500">Aucun paiement pour le moment.</p>}
      {donnees && donnees.paiements.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                <th className="py-2 pr-3 font-semibold">Date</th>
                <th className="py-2 pr-3 font-semibold">Client</th>
                <th className="py-2 pr-3 font-semibold">Objet</th>
                <th className="py-2 pr-3 font-semibold text-right">Montant</th>
                <th className="py-2 font-semibold">Statut</th>
              </tr>
            </thead>
            <tbody>
              {donnees.paiements.map((p) => (
                <tr key={p.id} className="border-b border-gray-50">
                  <td className="py-2 pr-3 whitespace-nowrap">{new Date(p.creeLe).toLocaleDateString("fr-FR")}</td>
                  <td className="py-2 pr-3">
                    {p.utilisateur.nom}
                    <span className="block text-xs text-gray-400">{p.utilisateur.email}</span>
                  </td>
                  <td className="py-2 pr-3">
                    {OBJETS[p.objet]}
                    {p.objet === "boost" && p.jours ? ` ${p.jours} j` : ""}
                    {p.objet === "abonnement" && p.plan ? ` ${p.plan}` : ""}
                    {p.bien && <span className="block text-xs text-gray-400">{p.bien.reference}</span>}
                  </td>
                  <td className="py-2 pr-3 text-right whitespace-nowrap">{formatFCFA(p.montant)}</td>
                  <td className={`py-2 font-semibold ${COULEURS[p.statut]}`}>{STATUTS[p.statut]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
