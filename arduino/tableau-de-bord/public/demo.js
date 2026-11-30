// Parcelle simulée : sert au mode démonstration du tableau de bord et au simulateur de boîtier.
// Le sol sèche le jour (évaporation + plante), l'arrosage le remonte par impulsions.
import { SOLS, reserve } from "./conseils.js";

export const REGLAGES_DEMO = { type_sol: "dior", culture: "Tomate", ...pick(SOLS.dior), bloquer_eau_salee: true };

function pick(s) {
  return { debut: s.debut, fin: s.fin, impulsion_min: s.impulsion_min, pause_min: s.pause_min };
}

// Générateur pseudo-aléatoire reproductible.
function hasard(graine) {
  let s = graine % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function creerParcelle({ reglages = { ...REGLAGES_DEMO }, humidite = 10.5, graine = 7 } = {}) {
  const aleat = hasard(graine);
  const bruit = (a) => (aleat() - 0.5) * 2 * a;
  const etat = { theta: humidite, vanne: false, phase: "repos", depuis: 0, eauCe: 1.12, manuel: false };

  function heureDecimale(t) {
    const d = new Date(t);
    return d.getUTCHours() + d.getUTCMinutes() / 60; // Sénégal : UTC+0
  }

  // Une minute de simulation.
  function minute(t, ordres = []) {
    const R = reglages;
    const s = SOLS[R.type_sol];
    for (const o of ordres) {
      if (o === "arroser") Object.assign(etat, { vanne: true, phase: "arrosage", depuis: 0, manuel: true });
      if (o === "stop") Object.assign(etat, { vanne: false, phase: "pause", depuis: 0, manuel: false });
    }
    const h = heureDecimale(t);
    const soleil = Math.max(0, Math.sin(((h - 6) / 13) * Math.PI)); // 6 h → 19 h
    etat.theta -= (3.4 / 60 / 8.3) * soleil * 1.6 + 0.0004; // ~3,4 points de vol. par jour
    if (etat.vanne) etat.theta += 0.42;
    etat.theta = Math.min(s.cc + 4, Math.max(s.pf - 1, etat.theta));

    const r = reserve(etat.theta, R.type_sol);
    etat.depuis++;
    if (etat.phase === "repos" && r < R.debut) Object.assign(etat, { vanne: true, phase: "arrosage", depuis: 0 });
    else if (etat.phase === "arrosage" && (r >= R.fin || etat.depuis >= R.impulsion_min)) {
      const fini = r >= R.fin || etat.manuel;
      Object.assign(etat, { vanne: false, phase: fini ? "repos" : "infiltration", depuis: 0, manuel: false });
    } else if (etat.phase === "infiltration" && etat.depuis >= R.pause_min) {
      Object.assign(etat, r >= R.fin ? { phase: "repos" } : { vanne: true, phase: "arrosage", depuis: 0 });
    } else if (etat.phase === "pause" && etat.depuis >= 60) etat.phase = "repos";

    etat.eauCe = Math.min(1.4, Math.max(0.9, etat.eauCe + bruit(0.004)));
    return etat;
  }

  function mesure(t) {
    const h = heureDecimale(t);
    const chaleur = Math.sin(((h - 9) / 24) * 2 * Math.PI);
    const arrondi = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
    return {
      t,
      eau_ce: arrondi(etat.eauCe + bruit(0.02), 2),
      eau_ph: arrondi(7.3 + bruit(0.06), 1),
      eau_temp: arrondi(28 + 3 * chaleur + bruit(0.3), 1),
      sol_humidite: arrondi(etat.theta + bruit(0.15), 1),
      sol_temp: arrondi(29 + 5 * chaleur + bruit(0.4), 1),
      sol_ce: Math.round(220 + 24 * etat.theta + bruit(15)),
      sol_ph: arrondi(6.6 + bruit(0.08), 1),
      sol_n: Math.round(36 + bruit(3)),
      sol_p: Math.round(19 + bruit(2)),
      sol_k: Math.round(92 + bruit(5)),
      vanne: etat.vanne,
      etat: etat.phase,
    };
  }

  return { minute, mesure, etat, reglages };
}

// Historique complet : une mesure toutes les `pasMin` minutes sur `heures` heures.
export function historique({ heures = 48, pasMin = 5, fin = Date.now(), parcelle = creerParcelle() } = {}) {
  const mesures = [];
  const debut = fin - heures * 3600e3;
  for (let t = debut, i = 0; t <= fin; t += 60e3, i++) {
    parcelle.minute(t);
    if (i % pasMin === 0) mesures.push(parcelle.mesure(t));
  }
  return { mesures, parcelle };
}
