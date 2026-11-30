"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconeStatut } from "@/components/Statut";
import { formatFCFA } from "@/lib/mock-data";

type Paiement = {
  id: string;
  objet: "boost" | "publication" | "abonnement";
  statut: "en_attente" | "paye" | "echoue" | "expire";
  montant: number;
  bienId: string | null;
  plan: string | null;
  jours: number | null;
};

const OBJETS = { boost: "Mise en avant de votre annonce", publication: "Publication de votre annonce", abonnement: "Abonnement" };

export default function RetourPaiement() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-gray-400">Chargement…</div>}>
      <Retour />
    </Suspense>
  );
}

// Page de retour après Wave : on interroge le serveur, qui vérifie le paiement directement chez Wave.
function Retour() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const [paiement, setPaiement] = useState<Paiement | null>(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    let essais = 0;
    let fini = false;
    async function verifier() {
      const r = await fetch(`/api/paiements/${encodeURIComponent(id)}`, { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setErreur(d.erreur ?? "Paiement introuvable.");
      setPaiement(d.paiement);
      fini = d.paiement?.statut !== "en_attente";
      if (!fini && ++essais < 20) setTimeout(verifier, 3000);
    }
    if (id) verifier();
    return () => {
      fini = true;
    };
  }, [id]);

  const suite = paiement?.bienId ? `/mes-annonces/${paiement.bienId}` : paiement?.objet === "abonnement" ? "/tableau-de-bord" : "/mes-annonces";
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8 text-center">
        {erreur ? (
          <p className="text-red">{erreur}</p>
        ) : !paiement || paiement.statut === "en_attente" ? (
          <>
            <h1 className="titre-page mb-2">Vérification du paiement…</h1>
            <p className="text-gray-500 text-sm">
              {params.get("erreur")
                ? "Le paiement n'a pas abouti chez Wave. Nous vérifions une dernière fois."
                : "Nous confirmons votre paiement auprès de Wave. Cela prend quelques secondes."}
            </p>
          </>
        ) : paiement.statut === "paye" ? (
          <>
            <IconeStatut type="ok" taille={40} />
            <h1 className="titre-page mt-3 mb-2">Paiement confirmé</h1>
            <p className="text-gray-600 text-sm mb-6">
              {OBJETS[paiement.objet]} : {formatFCFA(paiement.montant)}.{" "}
              {paiement.objet === "boost"
                ? `Votre annonce est en avant pendant ${paiement.jours} jours.`
                : paiement.objet === "publication"
                  ? "Votre annonce est en ligne."
                  : "Votre abonnement est actif."}
            </p>
            <Link href={suite} className="btn-primary">
              Continuer
            </Link>
          </>
        ) : (
          <>
            <h1 className="titre-page mb-2">Paiement non abouti</h1>
            <p className="text-gray-500 text-sm mb-6">Aucun montant n&apos;a été prélevé. Vous pouvez réessayer quand vous le souhaitez.</p>
            <Link href={suite} className="btn-navy">
              Revenir
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
