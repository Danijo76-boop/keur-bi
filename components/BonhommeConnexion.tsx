"use client";
import { useEffect, useRef, useState } from "react";
import { useLangue } from "@/lib/i18n/client";

/* ── Bonhomme de la connexion ──
   Une petite maison aux couleurs de KEUR GUI qui réagit à ce que fait la personne :
   - « attentif » : ses yeux suivent l'adresse email pendant la saisie ;
   - « cache » : il se cache les yeux pendant la saisie du mot de passe (« coucou » : il regarde entre ses mains
     quand le mot de passe est affiché en clair) ;
   - « echec » : il secoue la tête, l'air triste ;
   - « succes » : il saute de joie, avec des confettis.
   Purement décoratif : les messages restent écrits sous le formulaire pour les lecteurs d'écran. */

export type Humeur = "neutre" | "attentif" | "cache" | "coucou" | "echec" | "succes";

const CONFETTIS = Array.from({ length: 14 }, (_, i) => ({
  angle: (i / 14) * 360 + (i % 3) * 9,
  distance: 46 + (i % 4) * 10,
  couleur: ["#FF5A3C", "#0F2B3D", "#FFB3A3", "#27AE60"][i % 4],
  delai: (i % 5) * 30,
}));

// Épaules (gauche, droite), sur les côtés du corps.
const EPAULES = [
  [37, 84],
  [103, 84],
] as const;

export default function BonhommeConnexion({ humeur, regard = 0.5 }: { humeur: Humeur; regard?: number }) {
  const { t } = useLangue();
  // Clé d'animation : rejoue la secousse ou le saut à chaque nouvel échec ou succès.
  const [tour, setTour] = useState(0);
  useEffect(() => {
    if (humeur === "echec" || humeur === "succes") setTour((n) => n + 1);
  }, [humeur]);

  // Position des pupilles : de gauche à droite selon la longueur de l'email, vers le bas quand il lit.
  // Le regard suit le curseur (souris, doigt ou stylet) n'importe où dans la page.
  const boite = useRef<HTMLDivElement>(null);
  const [curseur, setCurseur] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    let image = 0;
    const suivre = (e: PointerEvent) => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => {
        const r = boite.current?.getBoundingClientRect();
        if (!r) return;
        // Vecteur depuis les yeux (vers 58 % de la hauteur du dessin), ramené à un rayon de 4 unités.
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.58);
        const d = Math.hypot(dx, dy);
        const force = Math.min(1, d / 120);
        setCurseur(d < 1 ? { x: 0, y: 0 } : { x: (dx / d) * 4 * force, y: (dy / d) * 3.5 * force });
      });
    };
    window.addEventListener("pointermove", suivre, { passive: true });
    window.addEventListener("pointerdown", suivre, { passive: true });
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener("pointermove", suivre);
      window.removeEventListener("pointerdown", suivre);
    };
  }, []);

  // Pendant la saisie de l'email, il lit le texte ; sinon il suit le curseur.
  const lit = humeur === "attentif";
  const px = lit ? -3.5 + Math.min(1, Math.max(0, regard)) * 7 : (curseur?.x ?? 0);
  const py = lit ? 3.5 : (curseur?.y ?? (humeur === "echec" ? 1.5 : 0));

  // Mains : au repos sur les côtés, sur les yeux (cache) ou juste dessous (coucou), en l'air (succès).
  const mains = {
    neutre: [
      [20, 100],
      [120, 100],
    ],
    attentif: [
      [22, 96],
      [118, 96],
    ],
    cache: [
      [57, 72],
      [83, 72],
    ],
    coucou: [
      [54, 89],
      [86, 89],
    ],
    echec: [
      [26, 108],
      [114, 108],
    ],
    succes: [
      [16, 50],
      [124, 50],
    ],
  }[humeur];

  const bulle = humeur === "echec" ? t("Oups !") : humeur === "succes" ? t("Bienvenue !") : "";
  const yeuxFermes = humeur === "cache";

  return (
    <div ref={boite} className="relative mx-auto w-36 h-36 select-none" aria-hidden>
      {bulle && (
        <span
          key={`bulle-${tour}`}
          className={`bonhomme-bulle absolute -top-3 left-[70%] whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold text-white shadow-carte ${
            humeur === "echec" ? "bg-navy-dark" : "bg-gold"
          }`}
        >
          {bulle}
        </span>
      )}
      <svg viewBox="0 0 140 140" className="w-full h-full overflow-visible">
        {/* Ombre au sol : se resserre quand il saute */}
        <ellipse
          key={`ombre-${tour}`}
          cx="70"
          cy="135"
          rx="32"
          ry="4.5"
          fill="#0F2B3D"
          opacity="0.12"
          className={humeur === "succes" ? "bonhomme-ombre" : ""}
        />

        <g key={`corps-${tour}`} className={humeur === "echec" ? "bonhomme-secoue" : humeur === "succes" ? "bonhomme-saute" : "bonhomme-respire"}>
          {/* Confettis du succès */}
          {humeur === "succes" &&
            CONFETTIS.map((c, i) => (
              <rect
                key={i}
                x="68"
                y="40"
                width="4"
                height="7"
                rx="1"
                fill={c.couleur}
                className="bonhomme-confetti"
                style={
                  {
                    "--dx": `${Math.cos((c.angle * Math.PI) / 180) * c.distance}px`,
                    "--dy": `${Math.sin((c.angle * Math.PI) / 180) * c.distance - 20}px`,
                    "--r": `${c.angle * 2}deg`,
                    animationDelay: `${c.delai}ms`,
                  } as React.CSSProperties
                }
              />
            ))}

          {/* Jambes et pieds, sous le corps : ils sautent et se secouent avec lui */}
          {(
            [
              [56, -1],
              [84, 1],
            ] as const
          ).map(([hanche, cote], i) => (
            <g
              key={`jambe-${i}`}
              className={
                humeur === "succes"
                  ? "bonhomme-jambe-saut"
                  : humeur === "echec"
                    ? i === 0
                      ? "bonhomme-trepigne"
                      : ""
                    : i === 0
                      ? "bonhomme-tape"
                      : "bonhomme-balance"
              }
              style={{ transformOrigin: `${hanche}px 106px`, ["--sens" as string]: cote } as React.CSSProperties}
            >
              <path d={`M${hanche} 104 L${hanche + cote * 2} 127`} stroke="#0F2B3D" strokeWidth="4.5" strokeLinecap="round" />
              <ellipse cx={hanche + cote * 5} cy="129.5" rx="8.5" ry="4.5" fill="#0F2B3D" />
              <ellipse cx={hanche + cote * 7} cy="128" rx="3" ry="1.4" fill="#fff" opacity="0.35" />
            </g>
          ))}

          {/* Cheminée et toit */}
          <rect x="90" y="24" width="10" height="20" rx="2" fill="#E8492B" />
          <path d="M24 58 L70 18 L116 58" fill="#FF5A3C" stroke="#FF5A3C" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />

          {/* Corps */}
          <rect x="34" y="50" width="72" height="60" rx="12" fill="#fff" stroke="#0F2B3D" strokeWidth="3" />

          {/* Joues */}
          <circle cx="46" cy="86" r="5" fill="#FF9A85" opacity={humeur === "succes" || humeur === "coucou" ? 0.8 : 0.45} />
          <circle cx="94" cy="86" r="5" fill="#FF9A85" opacity={humeur === "succes" || humeur === "coucou" ? 0.8 : 0.45} />

          {/* Sourcils */}
          <g stroke="#0F2B3D" strokeWidth="2.5" strokeLinecap="round" className="bonhomme-transition">
            {humeur === "echec" ? (
              <>
                <path d="M50 64 L62 60" />
                <path d="M90 64 L78 60" />
              </>
            ) : (
              <>
                <path d={humeur === "succes" ? "M50 59 Q56 55 62 59" : "M50 62 Q56 59 62 62"} fill="none" />
                <path d={humeur === "succes" ? "M78 59 Q84 55 90 59" : "M78 62 Q84 59 90 62"} fill="none" />
              </>
            )}
          </g>

          {/* Yeux */}
          {humeur === "succes" ? (
            <g stroke="#0F2B3D" strokeWidth="3" strokeLinecap="round" fill="none">
              <path d="M51 74 Q56 67 61 74" />
              <path d="M79 74 Q84 67 89 74" />
            </g>
          ) : (
            <g className={yeuxFermes ? "" : "bonhomme-cligne"}>
              {/* L'œil entier glisse un peu, son reflet un peu plus : le regard se lit de loin. */}
              <g style={{ transform: `translate(${px * 0.7}px, ${py * 0.7}px)` }} className="bonhomme-pupilles">
                <ellipse cx="56" cy="72" rx="6" ry={humeur === "echec" ? 4.5 : 6.5} fill="#0F2B3D" />
                <ellipse cx="84" cy="72" rx="6" ry={humeur === "echec" ? 4.5 : 6.5} fill="#0F2B3D" />
                <g style={{ transform: `translate(${px * 0.5}px, ${py * 0.5}px)` }} className="bonhomme-pupilles">
                  <circle cx="58" cy="70" r="2" fill="#fff" />
                  <circle cx="86" cy="70" r="2" fill="#fff" />
                </g>
              </g>
            </g>
          )}

          {/* Larme quand c'est raté */}
          {humeur === "echec" && <path d="M92 78 q3 5 0 8 q-3 -3 0 -8" fill="#62BBE0" className="bonhomme-larme" />}

          {/* Bouche */}
          <path
            d={
              humeur === "succes"
                ? "M58 88 Q70 102 82 88 Z"
                : humeur === "echec"
                  ? "M60 96 Q70 88 80 96"
                  : humeur === "coucou"
                    ? "M64 92 Q70 97 76 92"
                    : humeur === "cache"
                      ? "M65 93 L75 93"
                      : "M61 90 Q70 98 79 90"
            }
            fill={humeur === "succes" ? "#E8492B" : "none"}
            stroke="#0F2B3D"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Bras et mains, au premier plan pour pouvoir cacher les yeux. Chaque bras part de l'épaule ; le bras et la main
            gesticulent ensemble en tournant autour de l'épaule. */}
        {mains.map(([x, y], i) => {
          const [ex, ey] = EPAULES[i];
          const ox = ex - x;
          const oy = ey - y;
          // Coude : un peu vers l'extérieur et vers le bas, pour un bras souple.
          const coude = `${ox / 2 + (i === 0 ? -5 : 5)} ${oy / 2 + 5}`;
          const geste =
            humeur === "succes"
              ? "bonhomme-agite"
              : humeur === "cache" || humeur === "coucou"
                ? ""
                : humeur === "echec"
                  ? "bonhomme-bras-triste"
                  : "bonhomme-gesticule";
          return (
            <g key={i} style={{ transform: `translate(${x}px, ${y}px)` }} className="bonhomme-main">
              <g
                className={geste}
                style={
                  {
                    transformOrigin: `${ox}px ${oy}px`,
                    animationDelay: i === 0 ? "0s" : "-1.3s",
                    ["--sens" as string]: i === 0 ? -1 : 1,
                  } as React.CSSProperties
                }
              >
                <path d={`M${ox} ${oy} Q${coude} 0 0`} fill="none" stroke="#0F2B3D" strokeWidth="4.5" strokeLinecap="round" className="bonhomme-bras" />
                <circle r="9.5" fill="#FFB3A3" stroke="#0F2B3D" strokeWidth="2.5" />
                {/* Doigts écartés pour regarder entre ses mains */}
                {humeur === "coucou" && <path d="M-4 -9 L-4 -3 M0 -9.5 L0 -3 M4 -9 L4 -3" stroke="#0F2B3D" strokeWidth="1.6" strokeLinecap="round" />}
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
