"use client";
import { createContext, useContext, type ReactNode } from "react";
import { COOKIE_LANGUE, infosLangue, LANGUE_DEFAUT, traducteur, type Langue } from "./index";

const ContexteLangue = createContext<Langue>(LANGUE_DEFAUT);

// La langue vient du serveur (cookie) : la page arrive directement traduite, sans clignotement.
export function FournisseurLangue({ langue, children }: { langue: Langue; children: ReactNode }) {
  return <ContexteLangue.Provider value={langue}>{children}</ContexteLangue.Provider>;
}

export function useLangue() {
  const langue = useContext(ContexteLangue);
  return { langue, t: traducteur(langue), locale: infosLangue(langue).locale };
}

export function changerLangue(langue: Langue) {
  document.cookie = `${COOKIE_LANGUE}=${langue}; path=/; max-age=${365 * 86_400}; samesite=lax`;
  // Rechargement complet : les pages rendues par le serveur s'affichent aussi dans la nouvelle langue.
  window.location.reload();
}
