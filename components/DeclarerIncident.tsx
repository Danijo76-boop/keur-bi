"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Modal from "@/components/Modal";
import { IconeStatut } from "@/components/Statut";
import { useAuth } from "@/lib/auth";
import { useLangue } from "@/lib/i18n/client";
import { CATEGORIES_INCIDENT, DESCRIPTION_MAX, DESCRIPTION_MIN } from "@/lib/incidents";

// Ouvre le formulaire depuis n'importe où (pied de page, menu du compte…).
export const EVENEMENT_INCIDENT = "keurbi:signaler-incident";
export const ouvrirDeclarationIncident = () => window.dispatchEvent(new Event(EVENEMENT_INCIDENT));

const champ = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-navy mt-1 font-normal bg-white";

// Fenêtre « Signaler un problème », montée une seule fois dans la mise en page.
export default function DeclarerIncident() {
  const { t } = useLangue();
  const { user } = useAuth();
  const chemin = usePathname();
  const [ouvert, setOuvert] = useState(false);
  const [categorie, setCategorie] = useState("");
  const [description, setDescription] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [reference, setReference] = useState("");
  // La page où se trouvait la personne au moment d'ouvrir le formulaire : c'est souvent là qu'est le problème.
  const [page, setPage] = useState("");

  useEffect(() => {
    const ouvrir = () => {
      setPage(window.location.pathname + window.location.search);
      setReference("");
      setErreur("");
      setOuvert(true);
    };
    window.addEventListener(EVENEMENT_INCIDENT, ouvrir);
    return () => window.removeEventListener(EVENEMENT_INCIDENT, ouvrir);
  }, []);

  useEffect(() => {
    if (ouvert && !page) setPage(chemin);
  }, [ouvert, page, chemin]);

  function fermer() {
    setOuvert(false);
    if (reference) {
      setCategorie("");
      setDescription("");
      setReference("");
    }
  }

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (envoi) return;
    if (!categorie) return setErreur(t("Choisissez le type de problème."));
    if (description.trim().length < DESCRIPTION_MIN) return setErreur(t("Décrivez le problème en quelques mots de plus."));
    setErreur("");
    setEnvoi(true);
    try {
      const r = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categorie, description, page, ...(!user && { nom, email }) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setErreur(t(d.erreur ?? "Le service est momentanément indisponible."));
      else setReference(d.reference);
    } catch {
      setErreur(t("Connexion au serveur impossible. Vérifiez votre accès Internet."));
    } finally {
      setEnvoi(false);
    }
  }

  if (!ouvert) return null;

  return (
    <Modal titre={t("Signaler un problème")} sousTitre={reference ? undefined : t("Notre équipe le reçoit directement par email.")} onClose={fermer}>
      {reference ? (
        <div className="text-center py-2" role="status">
          <IconeStatut type="ok" />
          <p className="font-semibold text-gray-900 mt-2">{t("Merci, votre signalement a bien été envoyé.")}</p>
          <p className="text-sm text-gray-600 mt-1">
            {t("Référence :")} <strong className="font-mono">{reference}</strong>
          </p>
          <p className="text-sm text-gray-500 mt-2">{t("Une confirmation vous est envoyée par email. Nous revenons vers vous rapidement.")}</p>
          <button type="button" onClick={fermer} className="btn-navy w-full mt-5">
            {t("Fermer")}
          </button>
        </div>
      ) : (
        <form onSubmit={envoyer} className="flex flex-col gap-3">
          <label className="text-sm font-semibold text-gray-700">
            {t("Type de problème")}
            <select value={categorie} onChange={(e) => setCategorie(e.target.value)} className={champ} required>
              <option value="">{t("Choisir…")}</option>
              {CATEGORIES_INCIDENT.map((c) => (
                <option key={c.id} value={c.id}>
                  {t(c.libelle)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-gray-700">
            {t("Que s'est-il passé ?")}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, DESCRIPTION_MAX))}
              rows={5}
              required
              placeholder={t("Décrivez ce que vous faisiez, ce que vous attendiez et ce qui s'est produit.")}
              className={`${champ} resize-y`}
            />
            <span className="block text-xs text-gray-400 font-normal mt-1 text-end">
              {description.length} / {DESCRIPTION_MAX}
            </span>
          </label>
          {!user && (
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm font-semibold text-gray-700">
                {t("Votre nom")}
                <input value={nom} onChange={(e) => setNom(e.target.value)} required autoComplete="name" className={champ} />
              </label>
              <label className="text-sm font-semibold text-gray-700">
                {t("Votre email")}
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className={champ} />
              </label>
            </div>
          )}
          {page && (
            <p className="text-xs text-gray-400 break-all">
              {t("Page concernée :")} {page}
            </p>
          )}
          {erreur && (
            <p role="alert" className="text-red text-xs">
              {erreur}
            </p>
          )}
          <button type="submit" disabled={envoi} className="btn-navy w-full mt-1 disabled:opacity-60">
            {envoi ? t("Envoi…") : t("Envoyer le signalement")}
          </button>
        </form>
      )}
    </Modal>
  );
}

// Lien « Signaler un problème » (pied de page, pages d'aide).
export function LienIncident({ className }: { className?: string }) {
  const { t } = useLangue();
  return (
    <button type="button" onClick={ouvrirDeclarationIncident} className={className ?? "hover:text-gold text-start"}>
      {t("Signaler un problème")}
    </button>
  );
}
