"use client";
import { useLangue } from "@/lib/i18n/client";
import { tx } from "@/lib/i18n";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import BonhommeConnexion, { type Humeur } from "@/components/BonhommeConnexion";
import { Mail, User as UserIcon, Phone } from "@/components/icones";
import { suiteSure } from "@/lib/acces";
import Link from "next/link";
import { useAuth, motDePasseConforme, type Canal, type EtapeOTP } from "@/lib/auth";
import ReglesMotDePasse from "@/components/ReglesMotDePasse";
import ChampMotDePasse from "@/components/ChampMotDePasse";
import { PROFILS, PROFILS_DEMANDABLES, verifierInfosProfil, type ProfilDemandable } from "@/lib/profils";

export default function ConnexionPage() {
  const { t } = useLangue();
  return (
    <Suspense fallback={<div className="py-16 text-center text-gray-400">{t("Chargement…")}</div>}>
      <Formulaire />
    </Suspense>
  );
}

function Formulaire() {
  const { t } = useLangue();
  const params = useSearchParams();
  const { connexion, inscription } = useAuth();
  const [mode, setMode] = useState<"connexion" | "inscription">(params.get("mode") === "inscription" ? "inscription" : "connexion");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [profil, setProfil] = useState<ProfilDemandable>("acheteur");
  const [infosProfil, setInfosProfil] = useState<Record<string, string>>({});
  const [erreursChamps, setErreursChamps] = useState<Record<string, string>>({});
  const suite = suiteSure(params.get("suite"));
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  // Deuxième temps de la connexion : code reçu par WhatsApp.
  const [otp, setOtp] = useState<EtapeOTP | null>(null);
  // Bonhomme : champ en cours de saisie, mot de passe affiché, résultat de la dernière tentative.
  const { humeur, regard, setChamp, setMdpVisible, setResultat } = useBonhomme(email);

  // Retour à la page demandée avant la connexion ; sinon vérification d'identité (nouveau compte) ou tableau de bord.
  // Chargement complet plutôt que navigation interne : le navigateur garde en mémoire le renvoi vers la connexion
  // reçu avant d'être identifié, et y retomberait.
  const entrer = () => window.location.assign(suite ?? (mode === "inscription" ? "/kyc" : "/tableau-de-bord"));
  // Le bonhomme saute de joie un instant avant l'entrée dans l'espace.
  const feter = () => {
    setResultat("succes");
    setTimeout(entrer, matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 1100);
  };

  async function soumettre(e: React.FormEvent) {
    e.preventDefault();
    if (envoi) return;
    if (!email.trim() || !motDePasse || (mode === "inscription" && (!nom.trim() || !telephone.trim()))) {
      setErreur(t("Merci de remplir tous les champs."));
      return;
    }
    if (mode === "inscription") {
      const { erreurs } = verifierInfosProfil(profil, infosProfil);
      setErreursChamps(erreurs);
      if (Object.keys(erreurs).length) {
        setErreur(t("Complétez les champs obligatoires du profil « {profil} ».", { profil: t(PROFILS[profil].libelle) }));
        return;
      }
    }
    if (mode === "inscription" && !motDePasseConforme(motDePasse, email.trim())) {
      setErreur(t("Le mot de passe ne respecte pas encore toutes les règles indiquées sous le champ."));
      return;
    }
    setErreur("");
    setEnvoi(true);
    const resultat =
      mode === "inscription"
        ? await inscription({ nom: nom.trim(), email: email.trim(), motDePasse, telephone: telephone.trim() || undefined, profil, infosProfil })
        : await connexion(email.trim(), motDePasse);
    setEnvoi(false);
    if (resultat.ok === false) {
      setErreur(resultat.erreur);
      setResultat("echec");
      return;
    }
    if (resultat.ok === "otp") {
      setOtp(resultat.otp);
      return;
    }
    feter();
  }

  if (otp) {
    return (
      <EtapeCode
        otp={otp}
        numeroModifiable={mode === "inscription"}
        onChange={setOtp}
        onSucces={entrer}
        onAbandon={(message) => {
          setOtp(null);
          setMotDePasse("");
          setErreur(message ?? "");
          if (mode === "inscription") setMode("connexion");
        }}
      />
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8">
        <BonhommeConnexion humeur={humeur} regard={regard} />
        <h1 className="titre-page mb-1 text-center">{mode === "connexion" ? "Connexion" : "Créer un compte"}</h1>
        <p className="text-gray-500 text-sm text-center mb-6">
          {mode === "connexion" ? t("Accédez à votre espace KEUR GUI") : t("Rejoignez KEUR GUI en quelques secondes")}
        </p>

        {params.get("raison") === "inactivite" ? (
          <p role="status" className="text-sm bg-gold/10 border border-gold/30 text-navy-dark rounded-lg px-3 py-2.5 mb-5 text-center">
            {t("Vous avez été déconnecté après une période sans activité, pour protéger votre compte. Reconnectez-vous pour reprendre où vous en étiez.")}
          </p>
        ) : (
          suite && (
            <p className="text-sm bg-gold/10 border border-gold/30 text-navy-dark rounded-lg px-3 py-2.5 mb-5 text-center">
              {t("Cette page est réservée aux membres. Connectez-vous ou créez un compte gratuit pour y accéder.")}
            </p>
          )
        )}

        <form onSubmit={soumettre} className="flex flex-col gap-3">
          {mode === "inscription" && (
            <ChoixProfil
              profil={profil}
              onProfil={(p) => {
                setProfil(p);
                setErreursChamps({});
              }}
              infos={infosProfil}
              onInfo={(cle, v) => {
                setInfosProfil((i) => ({ ...i, [cle]: v }));
                setErreursChamps((e) => ({ ...e, [cle]: "" }));
              }}
              erreurs={erreursChamps}
            />
          )}
          {mode === "inscription" && (
            <>
              <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-2 focus-within:border-navy">
                <UserIcon size={16} className="text-gray-400 shrink-0" />
                <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder={t("Nom complet")} className="w-full text-sm outline-none" />
              </div>
              <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-2 focus-within:border-navy">
                <Phone size={16} className="text-gray-400 shrink-0" />
                <input
                  type="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  placeholder={t("Numéro WhatsApp")}
                  autoComplete="tel"
                  className="w-full text-sm outline-none"
                />
              </div>
            </>
          )}
          <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-2 focus-within:border-navy">
            <Mail size={16} className="text-gray-400 shrink-0" />
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setResultat(null);
              }}
              onFocus={() => setChamp("email")}
              onBlur={() => setChamp(null)}
              placeholder={t("Adresse email")}
              autoComplete="email"
              className="w-full text-sm outline-none"
            />
          </div>
          <ChampMotDePasse
            valeur={motDePasse}
            onChange={(v) => {
              setMotDePasse(v);
              setResultat(null);
            }}
            onFocusChange={(actif) => setChamp(actif ? "mdp" : null)}
            onVisibleChange={setMdpVisible}
            placeholder={t("Mot de passe")}
            autoComplete={mode === "inscription" ? "new-password" : "current-password"}
          />

          {mode === "inscription" && <ReglesMotDePasse motDePasse={motDePasse} email={email.trim()} />}
          {mode === "connexion" && (
            <Link
              href={`/mot-de-passe-oublie${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`}
              className="text-xs text-blue font-medium hover:underline self-end"
            >
              {t("Mot de passe oublié ?")}
            </Link>
          )}

          {erreur && (
            <p role="alert" className="text-red text-xs">
              {t(erreur)}
            </p>
          )}

          <button type="submit" disabled={envoi} className="btn-navy w-full mt-2 disabled:opacity-60">
            {envoi ? t("Un instant…") : mode === "connexion" ? t("Se connecter") : t("Créer mon compte")}
          </button>
        </form>

        <p className="text-sm text-gray-500 text-center mt-5">
          {mode === "connexion" ? (
            <>
              Pas encore de compte ?{" "}
              <button
                onClick={() => {
                  setMode("inscription");
                  setErreur("");
                }}
                className="text-blue font-medium hover:underline"
              >
                {t("Créer un compte")}
              </button>
            </>
          ) : (
            <>
              Déjà inscrit ?{" "}
              <button
                onClick={() => {
                  setMode("connexion");
                  setErreur("");
                }}
                className="text-blue font-medium hover:underline"
              >
                {t("Se connecter")}
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

const RENVOI_S = 30;
const LIBELLE_CANAL: Record<Canal, string> = { whatsapp: tx("sur WhatsApp"), sms: tx("par SMS"), email: tx("par email") };
const TITRE_CANAL: Record<Canal, string> = { whatsapp: tx("Vérification WhatsApp"), sms: tx("Vérification par SMS"), email: tx("Vérification par email") };

// Deuxième temps de la connexion : saisie du numéro WhatsApp (première fois) puis du code reçu.
function EtapeCode({
  otp,
  numeroModifiable,
  onChange,
  onSucces,
  onAbandon,
}: {
  otp: EtapeOTP;
  numeroModifiable: boolean;
  onChange: (o: EtapeOTP) => void;
  onSucces: () => void;
  onAbandon: (message?: string) => void;
}) {
  const { t } = useLangue();
  const { envoyerCode, verifierCode } = useAuth();
  const [numero, setNumero] = useState("");
  const [code, setCode] = useState("");
  const [changerNumero, setChangerNumero] = useState(false);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [attente, setAttente] = useState(otp.etape === "code" ? RENVOI_S : 0);
  const [humeur, setHumeur] = useState<Humeur>("neutre");

  useEffect(() => {
    if (attente <= 0) return;
    const minuterie = setTimeout(() => setAttente((a) => a - 1), 1000);
    return () => clearTimeout(minuterie);
  }, [attente]);

  async function demanderCode(numeroSaisi?: string, canal?: Canal) {
    if (envoi) return;
    setErreur("");
    setInfo("");
    setEnvoi(true);
    const r = await envoyerCode(otp.defi, numeroSaisi, canal);
    setEnvoi(false);
    if (!r.ok) {
      if (r.expire) return onAbandon(r.erreur);
      return setErreur(r.erreur);
    }
    onChange(r.otp);
    setCode("");
    setChangerNumero(false);
    setAttente(RENVOI_S);
    if (numeroSaisi === undefined && r.otp.etape === "code") setInfo(t("Un nouveau code vous a été envoyé {canal}.", { canal: t(LIBELLE_CANAL[r.otp.canal]) }));
  }

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    if (envoi) return;
    if (!/^\d{6}$/.test(code.trim())) return setErreur(t("Saisissez les 6 chiffres du code."));
    setErreur("");
    setEnvoi(true);
    const r = await verifierCode(otp.defi, code.trim());
    setEnvoi(false);
    if (r.ok === true) {
      setHumeur("succes");
      setTimeout(onSucces, matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 1100);
      return;
    }
    if (r.ok === false) {
      if (r.expire || /Recommencez depuis le début/.test(r.erreur)) return onAbandon(r.erreur);
      setErreur(r.erreur);
      setCode("");
      setHumeur("echec");
    }
  }

  const saisieNumero = otp.etape === "numero" || changerNumero;
  const titre = !saisieNumero && otp.etape === "code" ? t(TITRE_CANAL[otp.canal]) : t("Vérification de votre identité");

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8">
        <BonhommeConnexion humeur={humeur} />
        <h1 className="titre-page mb-1 text-center">{titre}</h1>

        {saisieNumero ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (numero.trim()) demanderCode(numero.trim());
              else setErreur(t("Indiquez votre numéro WhatsApp."));
            }}
            className="flex flex-col gap-3"
          >
            <p className="text-gray-500 text-sm text-center mb-3">
              {t(
                "Pour protéger votre compte, chaque connexion est confirmée par un code à usage unique. Indiquez votre numéro WhatsApp : le code y sera envoyé (ou par SMS si vous n'avez pas WhatsApp).",
              )}
            </p>
            <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-2 focus-within:border-navy">
              <Phone size={16} className="text-gray-400 shrink-0" />
              <input
                type="tel"
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                placeholder={t("77 123 45 67 ou +33 6 12 34 56 78")}
                autoComplete="tel"
                autoFocus
                className="w-full text-sm outline-none"
              />
            </div>
            {erreur && (
              <p role="alert" className="text-red text-xs">
                {t(erreur)}
              </p>
            )}
            <button type="submit" disabled={envoi} className="btn-navy w-full mt-2 disabled:opacity-60">
              {envoi ? t("Envoi…") : t("Recevoir le code")}
            </button>
            {otp.etape === "numero" && otp.autres.includes("email") && (
              <button type="button" disabled={envoi} onClick={() => demanderCode(undefined, "email")} className="text-sm text-blue font-medium hover:underline">
                {t("Je préfère recevoir le code par email")}
              </button>
            )}
            {changerNumero && (
              <button
                type="button"
                onClick={() => {
                  setChangerNumero(false);
                  setErreur("");
                }}
                className="text-sm text-blue font-medium hover:underline"
              >
                {t("Garder le numéro précédent")}
              </button>
            )}
          </form>
        ) : (
          otp.etape === "code" && (
            <form onSubmit={valider} className="flex flex-col gap-3">
              <p className="text-gray-500 text-sm text-center mb-3">
                {t("Saisissez le code à 6 chiffres envoyé {canal} à", { canal: t(LIBELLE_CANAL[otp.canal]) })}{" "}
                <span className="font-semibold text-gray-700 whitespace-nowrap">{otp.destination}</span>.{" "}
                {t("Il expire dans 10 minutes. Ne le communiquez à personne.")}
              </p>
              {otp.codeDemo && (
                <p className="text-sm bg-gold/10 border border-gold/30 text-navy-dark rounded-lg px-3 py-2.5 text-center" role="status">
                  {t("Mode démo, aucun moyen d'envoi configuré : votre code est")} <span className="font-mono font-bold tracking-widest">{otp.codeDemo}</span>
                </p>
              )}
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label={t("Code de vérification")}
                placeholder="••••••"
                autoFocus
                className="border border-gray-200 rounded-lg px-3 py-3 text-center text-2xl font-mono tracking-[0.5em] outline-none focus:border-navy"
              />
              {erreur && (
                <p role="alert" className="text-red text-xs">
                  {t(erreur)}
                </p>
              )}
              {info && !erreur && (
                <p role="status" className="text-green-700 text-xs">
                  {t(info)}
                </p>
              )}
              <button type="submit" disabled={envoi || code.length !== 6} className="btn-navy w-full mt-2 disabled:opacity-60">
                {envoi ? t("Vérification…") : t("Valider")}
              </button>
              <div className="flex flex-col items-center gap-1 text-sm">
                <button
                  type="button"
                  disabled={attente > 0 || envoi}
                  onClick={() => demanderCode()}
                  className="text-blue font-medium hover:underline disabled:text-gray-400 disabled:no-underline"
                >
                  {attente > 0 ? t("Renvoyer le code ({n} s)", { n: attente }) : t("Renvoyer le code")}
                </button>
                {otp.autres.map((c) => (
                  <button
                    key={c}
                    type="button"
                    disabled={envoi}
                    onClick={() => demanderCode(undefined, c)}
                    className="text-blue font-medium hover:underline disabled:text-gray-400"
                  >
                    {otp.canal === "whatsapp" ? t("Pas reçu sur WhatsApp ?") : t("Pas reçu ?")} {t("Recevoir {canal}", { canal: t(LIBELLE_CANAL[c]) })}
                  </button>
                ))}
                {numeroModifiable && (
                  <button
                    type="button"
                    onClick={() => {
                      setChangerNumero(true);
                      setErreur("");
                      setInfo("");
                    }}
                    className="text-blue font-medium hover:underline"
                  >
                    {t("Changer de numéro")}
                  </button>
                )}
              </div>
            </form>
          )
        )}

        <p className="text-sm text-gray-500 text-center mt-5">
          <button type="button" onClick={() => onAbandon()} className="text-blue font-medium hover:underline">
            {t("Annuler et revenir à la connexion")}
          </button>
        </p>
      </div>
    </div>
  );
}

// Choix du profil à l'inscription, avec les champs obligatoires du profil choisi.
function ChoixProfil({
  profil,
  onProfil,
  infos,
  onInfo,
  erreurs,
}: {
  profil: ProfilDemandable;
  onProfil: (p: ProfilDemandable) => void;
  infos: Record<string, string>;
  onInfo: (cle: string, valeur: string) => void;
  erreurs: Record<string, string>;
}) {
  const { t } = useLangue();
  const choisi = PROFILS[profil];
  return (
    <div className="flex flex-col gap-3">
      <label className="text-sm font-semibold text-gray-700">
        {t("Je m'inscris en tant que *")}
        <select
          value={profil}
          onChange={(e) => onProfil(e.target.value as ProfilDemandable)}
          className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-normal outline-none focus:border-navy bg-white"
        >
          {PROFILS_DEMANDABLES.map((p) => (
            <option key={p} value={p}>
              {PROFILS[p].libelle}
            </option>
          ))}
        </select>
        <span className="block text-xs font-normal text-gray-500 mt-1">{choisi.description}</span>
      </label>
      {choisi.champs.length > 0 && (
        <fieldset className="flex flex-col gap-3 bg-navy/5 rounded-lg p-3">
          <legend className="sr-only">Informations obligatoires du profil {choisi.libelle}</legend>
          <p className="text-xs text-gray-600">
            Informations obligatoires pour ce profil. Votre compte est créé tout de suite ; le profil <strong>{choisi.libelle}</strong> est activé après
            {t("vérification par l'équipe KEUR GUI.")}
          </p>
          {choisi.champs.map((c) => (
            <label key={c.cle} className="text-sm font-semibold text-gray-700">
              {c.libelle} *
              <input
                value={infos[c.cle] ?? ""}
                onChange={(e) => onInfo(c.cle, e.target.value)}
                placeholder={`Ex. ${c.exemple}`}
                aria-invalid={!!erreurs[c.cle]}
                className={`mt-1 w-full border rounded-lg px-3 py-2 text-sm font-normal outline-none bg-white ${erreurs[c.cle] ? "border-red" : "border-gray-200 focus:border-navy"}`}
              />
              {c.aide && !erreurs[c.cle] && <span className="block text-xs font-normal text-gray-500 mt-0.5">{c.aide}</span>}
              {erreurs[c.cle] && <span className="block text-xs font-normal text-red mt-0.5">{erreurs[c.cle]}</span>}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

// État du bonhomme de la connexion. Le départ d'un champ est retardé d'un instant : passer de l'email au mot de passe
// (ou cliquer sur l'œil) ne le fait pas revenir au repos entre les deux.
function useBonhomme(email: string) {
  const [champ, setChampImmediat] = useState<"email" | "mdp" | null>(null);
  const [mdpVisible, setMdpVisible] = useState(false);
  const [resultat, setResultat] = useState<"echec" | "succes" | null>(null);
  const depart = useRef<ReturnType<typeof setTimeout>>(undefined);
  const setChamp = (c: "email" | "mdp" | null) => {
    clearTimeout(depart.current);
    if (c) setChampImmediat(c);
    else depart.current = setTimeout(() => setChampImmediat(null), 150);
  };
  const humeur: Humeur = resultat ?? (champ === "mdp" ? (mdpVisible ? "coucou" : "cache") : champ === "email" ? "attentif" : "neutre");
  return { humeur, regard: Math.min(1, email.length / 28), setChamp, setMdpVisible, setResultat };
}
