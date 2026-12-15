"use client";
import { useRef, useState } from "react";
import { Camera } from "@/components/icones";
import Avatar from "@/components/Avatar";
import { popup } from "@/lib/popup";
import { ROLE_LABELS, useAuth, type User } from "@/lib/auth";

const COTE_MAX = 512; // une photo de profil n'a pas besoin de plus : envoi rapide même sur un réseau faible

// Recadre l'image au centre en carré, la réduit et la réencode en JPEG avant l'envoi.
function preparer(fichier: File): Promise<string> {
  return new Promise((resoudre, rejeter) => {
    const url = URL.createObjectURL(fichier);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const cote = Math.min(img.naturalWidth, img.naturalHeight);
      const sortie = Math.min(cote, COTE_MAX);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = sortie;
      const ctx = canvas.getContext("2d");
      if (!ctx || !cote) return rejeter(new Error("illisible"));
      ctx.drawImage(img, (img.naturalWidth - cote) / 2, (img.naturalHeight - cote) / 2, cote, cote, 0, 0, sortie, sortie);
      resoudre(canvas.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rejeter(new Error("illisible"));
    };
    img.src = url;
  });
}

// En-tête du profil : grande photo (ou initiale), bouton « Ajouter » / « Modifier », nom et profil.
export default function AProposDeMoi({ user, onModifier }: { user: User; onModifier: () => void }) {
  const { majPhoto } = useAuth();
  const entree = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);

  async function choisir(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(fichier.type)) return popup.erreur("Photo non acceptée", "Choisissez une image JPG, PNG ou WebP.");
    setEnvoi(true);
    try {
      const r = await majPhoto(await preparer(fichier));
      if (r.ok === true) popup.succes("Photo de profil enregistrée");
      else if (r.ok === false) popup.erreur("Photo non enregistrée", r.erreur);
    } catch {
      popup.erreur("Photo non enregistrée", "Cette image n'a pas pu être lue. Essayez avec une autre photo.");
    } finally {
      setEnvoi(false);
    }
  }

  async function retirer() {
    setEnvoi(true);
    const r = await majPhoto(null);
    setEnvoi(false);
    if (r.ok === false) popup.erreur("Photo non retirée", r.erreur);
  }

  return (
    <section aria-labelledby="a-propos" className="mb-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h1 id="a-propos" className="titre-page">
          À propos de moi
        </h1>
        <button type="button" onClick={onModifier} className="text-sm font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800 px-4 py-2 rounded-xl">
          Modifier
        </button>
      </div>

      <div className="card rounded-3xl shadow-[0_6px_24px_-8px_rgba(27,42,74,0.25)] px-6 pt-8 pb-6 flex flex-col items-center text-center max-w-sm">
        <div className="relative mb-6">
          <Avatar nom={user.nom} photo={user.photo} className={`w-32 h-32 text-6xl ${envoi ? "opacity-60" : ""}`} />
          <button
            type="button"
            disabled={envoi}
            onClick={() => entree.current?.click()}
            className="absolute inset-x-0 mx-auto w-fit -bottom-4 flex items-center gap-1.5 bg-white text-gray-900 text-sm font-semibold px-4 py-2 rounded-full shadow-[0_4px_14px_rgba(0,0,0,0.18)] hover:bg-gray-50 whitespace-nowrap disabled:opacity-70"
          >
            <Camera size={16} /> {envoi ? "Envoi…" : user.photo ? "Modifier" : "Ajouter"}
          </button>
          <input
            ref={entree}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Choisir une photo de profil"
            onChange={choisir}
          />
        </div>
        <div className="font-display text-3xl font-extrabold text-gray-900 break-words max-w-full">{user.nom}</div>
        <div className="text-sm text-gray-500 mt-0.5">{ROLE_LABELS[user.role]}</div>
        {user.photo && (
          <button type="button" disabled={envoi} onClick={retirer} className="text-xs text-gray-400 hover:text-red mt-3">
            Retirer la photo
          </button>
        )}
      </div>
    </section>
  );
}
