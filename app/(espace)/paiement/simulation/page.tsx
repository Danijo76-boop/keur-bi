"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function SimulationPaiement() {
  return (
    <Suspense fallback={null}>
      <Simulation />
    </Suspense>
  );
}

// Remplace la page Wave tant qu'aucune clé n'est configurée (développement uniquement) : aucun argent ne circule.
function Simulation() {
  const id = useSearchParams().get("id") ?? "";
  const [erreur, setErreur] = useState("");
  async function confirmer() {
    const r = await fetch("/api/paiements/simulation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (!r.ok) return setErreur("Simulation indisponible (clé Wave configurée ou site en production).");
    window.location.assign(`/paiement/retour?id=${encodeURIComponent(id)}`);
  }
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8 text-center">
        <p className="text-xs font-bold uppercase text-gold-dark mb-2">Paiement simulé</p>
        <h1 className="titre-page mb-2">Wave (test)</h1>
        <p className="text-gray-500 text-sm mb-6">Aucune clé Wave n&apos;est configurée : ce paiement est simulé, aucun argent ne circule.</p>
        {erreur && <p className="text-red text-sm mb-4">{erreur}</p>}
        <div className="flex gap-2 justify-center">
          <button onClick={confirmer} className="btn-primary">
            Simuler un paiement réussi
          </button>
          <a href={`/paiement/retour?id=${encodeURIComponent(id)}&erreur=1`} className="btn-navy">
            Annuler
          </a>
        </div>
      </div>
    </div>
  );
}
