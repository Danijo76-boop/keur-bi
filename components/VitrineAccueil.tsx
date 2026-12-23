"use client";
import { useLangue } from "@/lib/i18n/client";
import { usePrixAffiche } from "@/components/Prix";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FileCheck, MapPin, Shield } from "@/components/icones";
import { Inclinaison } from "@/components/Dynamique";
import { Bien, estLocation } from "@/lib/mock-data";
import { useParametres } from "@/lib/parametres";

const DUREE_MS = 5500;

/* ── Vitrine de l'accueil ──
   Fait défiler les annonces en vedette (complétées par les plus récentes) avec un fondu.
   Le défilement s'arrête quand la souris est dessus ou que la personne a demandé à limiter les animations.
   Les étiquettes suivent l'annonce affichée : « Titre Foncier vérifié » n'apparaît que si c'est vrai. */
export default function VitrineAccueil({ biens, depart = 0 }: { biens: Bien[]; depart?: number }) {
  const { t } = useLangue();
  const prix = usePrixAffiche();
  const [actif, setActif] = useState(depart % Math.max(biens.length, 1));
  const [pause, setPause] = useState(false);
  const { flags } = useParametres();

  useEffect(() => {
    if (biens.length < 2 || pause || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const minuterie = setInterval(() => setActif((i) => (i + 1) % biens.length), DUREE_MS);
    return () => clearInterval(minuterie);
  }, [biens.length, pause]);

  const bien = biens[actif];
  if (!bien) return null;
  const location = estLocation(bien);

  return (
    <div
      className="entree relative hidden lg:block w-full"
      style={{ "--d": "300ms" } as React.CSSProperties}
      onMouseEnter={() => setPause(true)}
      onMouseLeave={() => setPause(false)}
      onFocus={() => setPause(true)}
      onBlur={() => setPause(false)}
    >
      <Link href={`/annonces/${bien.id}`} className="block group" aria-label={`${bien.titre}, ${prix(bien)}`}>
        <Inclinaison className="relative rounded-xl">
          <div className="relative h-[28rem] rounded-xl overflow-hidden shadow-[0_40px_80px_-36px_rgba(15,43,61,0.55)] bg-navy-dark">
            {biens.map((b, i) => (
              <Image
                key={b.id}
                src={b.photo.replace("w=600", "w=1200")}
                alt={i === actif ? b.titre : ""}
                fill
                priority={i === actif}
                sizes="560px"
                unoptimized={!b.photo.startsWith("http")}
                className={`object-cover transition-[opacity,transform] duration-1000 group-hover:scale-105 ${i === actif ? "opacity-100" : "opacity-0"}`}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-navy-dark/90 via-navy-dark/10 to-transparent" />
            <div key={bien.id} className="absolute left-5 right-5 bottom-12 text-white animate-[apparition_0.6s_ease-out]">
              <div className="text-white/70 text-xs mb-1 flex items-center gap-1">
                <MapPin size={12} className="text-gold" /> {bien.quartier}, {bien.ville}
              </div>
              <div className="font-display font-bold text-lg leading-snug">{bien.titre}</div>
              <div className="font-display font-extrabold text-2xl text-gold mt-1">
                <bdi>{prix(bien)}</bdi>
              </div>
            </div>
          </div>
        </Inclinaison>

        {!location && bien.is_verified_tf && flags.badgeTF && (
          <div className="flotte absolute -left-8 top-10 bg-white text-gray-800 rounded-lg px-4 py-3 shadow-flottant flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-green-light/15 flex items-center justify-center">
              <Shield size={20} className="text-green-light" />
            </span>
            <span>
              <span className="block text-sm font-bold text-navy-dark">{t("Titre Foncier vérifié")}</span>
              <span className="block text-xs text-gray-500">{t("Contrôlé par un notaire")}</span>
            </span>
          </div>
        )}
        <div className="flotte-decale absolute -right-6 top-1/3 bg-white text-gray-800 rounded-lg px-4 py-3 shadow-flottant flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-gold/15 flex items-center justify-center">
            <FileCheck size={20} className="text-gold" />
          </span>
          <span>
            <span className="block text-sm font-bold text-navy-dark">{location ? t("Visite en un clic") : t("Dossier 100 % en ligne")}</span>
            <span className="block text-xs text-gray-500">{location ? t("Demandez un rendez-vous") : t("De l'offre à l'acte")}</span>
          </span>
        </div>
      </Link>

      {/* Vignettes des autres annonces, posées sur le bas de la photo */}
      {biens.length > 1 && (
        <div className="absolute left-5 bottom-[-1.75rem] flex gap-2" role="tablist" aria-label={t("Annonces en vitrine")}>
          {biens.map((b, i) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={i === actif}
              aria-label={`Afficher ${b.titre}`}
              onClick={() => setActif(i)}
              className={`relative w-20 h-14 rounded-md overflow-hidden ring-2 transition-all shadow-carte ${i === actif ? "ring-gold scale-105" : "ring-white opacity-80 hover:opacity-100"}`}
            >
              <Image src={b.photo} alt="" fill sizes="80px" unoptimized={!b.photo.startsWith("http")} className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
