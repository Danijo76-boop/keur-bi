"use client";
import { useLangue } from "@/lib/i18n/client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useParametres } from "@/lib/parametres";
import { AVERTISSEMENT_SECONDES, delaiInactivite, SIGNAL_ACTIVITE_MS } from "@/lib/inactivite";

/* Déconnexion après une période sans activité (délai réglé dans Administration → Paramètres).
   L'activité est partagée entre les onglets ouverts : bouger dans l'un garde la session ouverte dans tous.
   Une minute avant l'échéance, une fenêtre propose de rester connecté ; sans réponse, la session est fermée. */

const CLE = "keurbi_activite";
const EVENEMENTS = ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchstart"] as const;

function lireStockee(): number {
  try {
    return Number(localStorage.getItem(CLE)) || 0;
  } catch {
    return 0;
  }
}

export default function DeconnexionInactivite() {
  const { user, logout } = useAuth();
  const { t } = useLangue();
  const minutes = delaiInactivite(useParametres().delaiInactivite);
  const [restant, setRestant] = useState<number | null>(null);
  const derniere = useRef(0);
  const dernierSignal = useRef(0);
  const fermeture = useRef(false);
  // Fonction de déconnexion lue au moment voulu : la changer ne doit pas remettre le compteur d'inactivité à zéro.
  const deconnecter = useRef(logout);
  deconnecter.current = logout;

  useEffect(() => {
    if (!user || !minutes) return;
    const delaiMs = minutes * 60_000;
    fermeture.current = false;
    derniere.current = Math.max(Date.now(), lireStockee());
    dernierSignal.current = Date.now();
    let avertissement = false;

    const noter = (maintenant: number) => {
      derniere.current = maintenant;
      try {
        localStorage.setItem(CLE, String(maintenant));
      } catch {
        /* stockage indisponible : l'onglet suit son activité seul */
      }
      // Signal au serveur, au plus toutes les deux minutes ; il confirme aussi que la session est toujours ouverte.
      if (maintenant - dernierSignal.current > SIGNAL_ACTIVITE_MS) {
        dernierSignal.current = maintenant;
        fetch("/api/auth/moi", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { utilisateur?: unknown } | null) => {
            if (d && d.utilisateur === null) fermer();
          })
          .catch(() => {});
      }
    };

    const activite = () => {
      // Pendant l'avertissement, seul le bouton « Rester connecté » prolonge la session.
      if (avertissement) return;
      const maintenant = Date.now();
      if (maintenant - derniere.current > 5_000) noter(maintenant);
    };

    async function fermer() {
      if (fermeture.current) return;
      fermeture.current = true;
      await deconnecter.current().catch(() => {});
      const suite = window.location.pathname + window.location.search;
      window.location.assign(`/connexion?raison=inactivite&suite=${encodeURIComponent(suite)}`);
    }

    const verifier = () => {
      const inactif = Date.now() - Math.max(derniere.current, lireStockee());
      const reste = Math.ceil((delaiMs - inactif) / 1000);
      if (reste <= 0) {
        setRestant(null);
        fermer();
      } else if (reste <= AVERTISSEMENT_SECONDES) {
        avertissement = true;
        setRestant(reste);
      } else {
        avertissement = false;
        setRestant(null);
      }
    };

    const rester = () => {
      avertissement = false;
      dernierSignal.current = 0; // prolonge aussi la session côté serveur tout de suite
      noter(Date.now());
      setRestant(null);
    };
    window.addEventListener("keurbi:rester-connecte", rester);
    window.addEventListener("keurbi:deconnecter", fermer);
    for (const e of EVENEMENTS) window.addEventListener(e, activite, { passive: true });
    // Retour sur l'onglet ou réveil du téléphone : les minuteries ont pu être suspendues, on vérifie aussitôt.
    document.addEventListener("visibilitychange", verifier);
    const minuterie = setInterval(verifier, 1_000);
    return () => {
      window.removeEventListener("keurbi:rester-connecte", rester);
      window.removeEventListener("keurbi:deconnecter", fermer);
      for (const e of EVENEMENTS) window.removeEventListener(e, activite);
      document.removeEventListener("visibilitychange", verifier);
      clearInterval(minuterie);
      setRestant(null);
    };
  }, [user, minutes]);

  if (restant === null) return null;
  const rester = () => window.dispatchEvent(new Event("keurbi:rester-connecte"));
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="inactivite-titre"
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 text-center">
        <h3 id="inactivite-titre" className="font-bold text-gray-900 text-lg">
          {t("Toujours là ?")}
        </h3>
        <p className="text-sm text-gray-600 mt-2">
          {t("Sans activité depuis un moment, vous serez déconnecté dans {n} s pour protéger votre compte.", { n: restant })}
        </p>
        <div className="flex flex-col gap-2 mt-5">
          <button type="button" onClick={rester} className="btn-navy w-full" autoFocus>
            {t("Rester connecté")}
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("keurbi:deconnecter"))}
            className="text-sm text-gray-500 hover:text-gray-700 py-1"
          >
            {t("Me déconnecter")}
          </button>
        </div>
      </div>
    </div>
  );
}
