"use client";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "@/components/icones";
import { libelleCategorie, STATUTS_INCIDENT, type StatutIncident } from "@/lib/incidents";
import { popup } from "@/lib/popup";

type Incident = {
  id: string;
  reference: string;
  categorie: string;
  description: string;
  page: string | null;
  appareil: string | null;
  nom: string;
  email: string;
  utilisateurId: string | null;
  statut: StatutIncident;
  creeLe: string;
};

const COULEUR: Record<StatutIncident, string> = { nouveau: "bg-red/10 text-red", en_cours: "bg-gold/15 text-navy-dark", resolu: "bg-green/10 text-green" };
const FILTRES: { val: StatutIncident | ""; label: string }[] = [
  { val: "", label: "Tous" },
  { val: "nouveau", label: "Nouveaux" },
  { val: "en_cours", label: "En cours" },
  { val: "resolu", label: "Résolus" },
];

// Incidents déclarés par les clients : les nouveaux en premier ; chacun peut passer « en cours » puis « résolu ».
export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[] | null>(null);
  const [filtre, setFiltre] = useState<StatutIncident | "">("");
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    setErreur("");
    const r = await fetch("/api/admin/incidents", { cache: "no-store" }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    if (!r?.ok) return setErreur(d?.erreur ?? "Chargement impossible.");
    setIncidents(d.incidents);
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  async function changer(id: string, statut: StatutIncident) {
    const r = await fetch("/api/admin/incidents", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, statut }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return popup.erreur("Incident non mis à jour", d.erreur);
    setIncidents((l) => l?.map((i) => (i.id === id ? { ...i, statut } : i)) ?? null);
  }

  const visibles = (incidents ?? []).filter((i) => !filtre || i.statut === filtre);
  const nbNouveaux = (incidents ?? []).filter((i) => i.statut === "nouveau").length;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-1">
        <h1 className="titre-page">Incidents déclarés</h1>
        <button type="button" onClick={charger} className="text-sm text-blue flex items-center gap-1 hover:underline">
          <RefreshCw size={14} /> Actualiser
        </button>
      </div>
      <p className="text-gray-500 text-sm mb-4">
        Signalements envoyés par les clients depuis « Signaler un problème ». Chacun est aussi envoyé par email à l&apos;équipe.
        {nbNouveaux > 0 && <strong className="text-red"> {nbNouveaux} à traiter.</strong>}
      </p>

      <div className="flex flex-wrap gap-2 mb-4">
        {FILTRES.map((f) => (
          <button
            key={f.val}
            type="button"
            aria-pressed={filtre === f.val}
            onClick={() => setFiltre(f.val)}
            className={`text-xs px-3 py-1.5 rounded-full border font-medium ${filtre === f.val ? "bg-navy text-white border-navy" : "bg-white text-gray-600 border-gray-200"}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {erreur && <p className="text-red text-sm mb-3">{erreur}</p>}
      {incidents === null && !erreur && <p className="text-gray-400 text-sm">Chargement…</p>}
      {incidents && visibles.length === 0 && <div className="card p-8 text-center text-gray-400 text-sm">Aucun incident.</div>}

      <div className="flex flex-col gap-3">
        {visibles.map((i) => (
          <article key={i.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="font-mono text-xs font-bold text-navy">{i.reference}</span>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${COULEUR[i.statut]}`}>{STATUTS_INCIDENT[i.statut]}</span>
              <span className="text-sm font-semibold text-gray-800">{libelleCategorie(i.categorie)}</span>
              <span className="text-xs text-gray-400 ms-auto">{new Date(i.creeLe).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
            </div>
            <p className="text-sm text-gray-700 whitespace-pre-wrap break-words mb-2">{i.description}</p>
            <div className="text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1 mb-3">
              <span>
                {i.nom} ·{" "}
                <a className="text-blue hover:underline" href={`mailto:${i.email}?subject=${encodeURIComponent(`Votre signalement ${i.reference}`)}`}>
                  {i.email}
                </a>
                {i.utilisateurId ? " · compte" : " · visiteur"}
              </span>
              {i.page && (
                <a className="text-blue hover:underline break-all" href={i.page}>
                  {i.page}
                </a>
              )}
              {i.appareil && <span>{i.appareil}</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              {(["nouveau", "en_cours", "resolu"] as const)
                .filter((s) => s !== i.statut)
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => changer(i.id, s)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-200 hover:border-navy hover:text-navy"
                  >
                    {s === "nouveau" ? "Rouvrir" : s === "en_cours" ? "Prendre en charge" : "Marquer résolu"}
                  </button>
                ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
