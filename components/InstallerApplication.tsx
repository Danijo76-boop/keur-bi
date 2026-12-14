"use client";
import { useLangue } from "@/lib/i18n/client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { X } from "@/components/icones";

/* ── Application installable (PWA) ──
   Enregistre le service worker (fonctionnement avec un réseau faible, page hors connexion), puis propose
   d'installer KEUR GUI sur l'écran d'accueil :
   - Android / Chrome : bouton « Installer » (invite du navigateur) ;
   - iPhone / Safari : explication en deux gestes (Partager → Sur l'écran d'accueil), Safari n'ayant pas d'invite.
   Le bandeau ne s'affiche pas dans l'application déjà installée, et se fait oublier 30 jours si on le ferme. */

type InviteInstallation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const CLE = "keurgui_installation_refusee";
const TRENTE_JOURS = 30 * 86_400_000;

const dejaInstallee = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function refuseeRecemment(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(CLE) ?? 0) < TRENTE_JOURS;
  } catch {
    return false;
  }
}

export default function InstallerApplication() {
  const { t } = useLangue();
  const [invite, setInvite] = useState<InviteInstallation | null>(null);
  const [iphone, setIphone] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (dejaInstallee() || refuseeRecemment()) return;

    const surInvite = (e: Event) => {
      e.preventDefault(); // on garde l'invite pour notre propre bouton
      setInvite(e as InviteInstallation);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", surInvite);

    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (ios) {
      setIphone(true);
      const t = setTimeout(() => setVisible(true), 4000); // laisse d'abord la page se découvrir
      return () => {
        clearTimeout(t);
        window.removeEventListener("beforeinstallprompt", surInvite);
      };
    }
    const installee = () => setVisible(false);
    window.addEventListener("appinstalled", installee);
    return () => {
      window.removeEventListener("beforeinstallprompt", surInvite);
      window.removeEventListener("appinstalled", installee);
    };
  }, []);

  function fermer() {
    setVisible(false);
    try {
      localStorage.setItem(CLE, String(Date.now()));
    } catch {
      /* rien à faire */
    }
  }

  async function installer() {
    if (!invite) return;
    await invite.prompt();
    const { outcome } = await invite.userChoice;
    if (outcome === "accepted") setVisible(false);
    else fermer();
    setInvite(null);
  }

  if (!visible) return null;
  return (
    <div
      role="dialog"
      aria-label={t("Installer l'application KEUR GUI")}
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:start-4 sm:end-auto sm:w-96 z-[65] bg-white rounded-2xl shadow-flottant border border-gray-100 p-4 flex gap-3 items-start print:hidden"
    >
      <Image src="/icones/icone-192.png" alt="" width={48} height={48} className="w-12 h-12 rounded-xl shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-gray-900 text-sm">{t("Installer l'application KEUR GUI")}</p>
        {iphone ? (
          <p className="text-xs text-gray-600 mt-0.5">
            {t("Dans Safari, touchez")} <strong>{t("Partager")}</strong> {t("(le carré avec une flèche vers le haut), puis")}{" "}
            <strong>{t("« Sur l'écran d'accueil »")}</strong>.
          </p>
        ) : (
          <>
            <p className="text-xs text-gray-600 mt-0.5">{t("Accès direct depuis votre écran d'accueil, en plein écran, même avec un réseau faible.")}</p>
            <button type="button" onClick={installer} className="btn-primary text-sm px-4 py-1.5 mt-2">
              {t("Installer")}
            </button>
          </>
        )}
      </div>
      <button type="button" onClick={fermer} aria-label={t("Plus tard")} className="text-gray-400 hover:text-gray-600 p-1 -m-1">
        <X size={18} />
      </button>
    </div>
  );
}
