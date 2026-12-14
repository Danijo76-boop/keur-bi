import "server-only";
import { cookies, headers } from "next/headers";
import { COOKIE_LANGUE, LANGUES, langueValide, traducteur, type Langue } from "./index";

// Langue du visiteur : celle qu'il a choisie, sinon celle de son navigateur si le site la propose, sinon le français.
export async function langueServeur(): Promise<Langue> {
  const choisie = (await cookies()).get(COOKIE_LANGUE)?.value;
  if (choisie) return langueValide(choisie);
  const accept = (await headers()).get("accept-language") ?? "";
  const premiere = accept.split(",")[0]?.trim().slice(0, 2).toLowerCase();
  return LANGUES.some((l) => l.code === premiere) ? (premiere as Langue) : "fr";
}

export async function tServeur() {
  return traducteur(await langueServeur());
}
