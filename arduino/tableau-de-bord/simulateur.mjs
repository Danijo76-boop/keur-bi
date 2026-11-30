// Faux boîtier : envoie au serveur les mesures d'une parcelle simulée, exactement comme le ferait l'ESP32.
//
//   node simulateur.mjs --cle <clé du boîtier> [--serveur http://localhost:3000] [--historique 48] [--vitesse 60]
//
// --historique : heures de mesures passées envoyées d'abord (pour avoir des courbes tout de suite)
// --vitesse    : minutes simulées entre deux envois en direct (un envoi toutes les 3 secondes)

import { creerParcelle } from "./public/demo.js";
import { SOLS } from "./public/conseils.js";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(" ")
    .split("--")
    .filter(Boolean)
    .map((a) => a.trim().split(/\s+/)),
);
const SERVEUR = args.serveur ?? "http://localhost:3000";
const CLE = args.cle;
const HISTORIQUE_H = Number(args.historique ?? 48);
const VITESSE = Number(args.vitesse ?? 5);
const PAS_ENVOI_MIN = 5;

if (!CLE) {
  console.error("Usage : node simulateur.mjs --cle <clé du boîtier> [--serveur URL] [--historique 48] [--vitesse 5]");
  process.exit(1);
}

const parcelle = creerParcelle({ graine: Date.now() % 100000 });

async function envoyer(m) {
  const rep = await fetch(`${SERVEUR}/api/mesures`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${CLE}` },
    body: JSON.stringify(m),
  });
  if (!rep.ok) throw new Error(`serveur : ${rep.status} ${(await rep.json()).erreur}`);
  const { reglages, ordres } = await rep.json();
  Object.assign(parcelle.reglages, reglages);
  return ordres;
}

let t = Date.now() - HISTORIQUE_H * 3600e3;
let ordres = [];
let compteur = 0;

// 1. Rattrapage de l'historique, aussi vite que possible.
while (t < Date.now()) {
  parcelle.minute(t, ordres);
  ordres = [];
  if (compteur++ % PAS_ENVOI_MIN === 0) {
    ordres = await envoyer(parcelle.mesure(t));
    if (compteur === 1) {
      // le serveur vient de donner le type de sol : partir d'un sol aux deux tiers plein
      const s = SOLS[parcelle.reglages.type_sol];
      parcelle.etat.theta = s.cc - 0.3 * (s.cc - s.pf);
    }
  }
  t += 60e3;
}
console.log(`${Math.round(compteur / PAS_ENVOI_MIN)} mesures d'historique envoyées. Envoi en direct : ${VITESSE} min simulées toutes les 3 secondes...`);

// 2. En direct : le temps simulé avance plus vite, mais les mesures sont datées « maintenant ».
setInterval(async () => {
  try {
    for (let i = 0; i < VITESSE; i++) {
      parcelle.minute(Date.now(), ordres);
      ordres = [];
    }
    const m = parcelle.mesure(Date.now());
    ordres = await envoyer(m);
    const statut = m.vanne ? "vanne OUVERTE" : "vanne fermée";
    console.log(
      `${new Date().toLocaleTimeString("fr-FR")}  sol ${m.sol_humidite} %vol  eau ${m.eau_ce} mS/cm  ${statut}${ordres.length ? "  ordre reçu : " + ordres.join(", ") : ""}`,
    );
  } catch (e) {
    console.error("Envoi impossible :", e.message);
  }
}, 3000);
