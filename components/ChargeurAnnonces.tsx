"use client";
import { useEffect } from "react";
import { chargerBiensBase } from "@/lib/annonces";
import { chargerParametres } from "@/lib/parametres";

// Récupère les annonces de la base au démarrage, puis à chaque retour sur l'onglet,
// pour que toutes les pages affichent les données du serveur.
export default function ChargeurAnnonces() {
  useEffect(() => {
    chargerBiensBase();
    // Paramètres de la plateforme (fonctions actives, tarifs, maintenance), identiques pour tous les visiteurs.
    chargerParametres();
    const rafraichir = () => {
      if (document.visibilityState !== "visible") return;
      chargerBiensBase(true);
      chargerParametres();
    };
    document.addEventListener("visibilitychange", rafraichir);
    return () => document.removeEventListener("visibilitychange", rafraichir);
  }, []);
  return null;
}
