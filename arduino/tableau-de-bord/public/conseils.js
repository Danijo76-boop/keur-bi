// Règles agronomiques partagées par le serveur, le simulateur et le tableau de bord.
// Aucune dépendance : ce fichier tourne aussi bien dans Node que dans le navigateur.

// Types de sol : humidité volumique (%) au point de flétrissement (pf) et à la capacité au champ (cc).
// La « réserve en eau » va de 0 % (pf, la plante ne peut plus boire) à 100 % (cc, le sol est plein).
export const SOLS = {
  dior: { nom: "Dior (sableux)", pf: 4, cc: 12, debut: 55, fin: 95, impulsion_min: 4, pause_min: 6 },
  deckdior: { nom: "Deck-dior (intermédiaire)", pf: 11, cc: 24, debut: 50, fin: 95, impulsion_min: 5, pause_min: 15 },
  deck: { nom: "Deck (argileux)", pf: 22, cc: 38, debut: 45, fin: 90, impulsion_min: 3, pause_min: 25 },
};

// CE de l'eau d'irrigation (mS/cm) donnant 100 % et 50 % du rendement (FAO, Ayers & Westcot 1985, tableau 4).
export const CULTURES = {
  Haricot: [0.7, 2.4],
  Carotte: [0.7, 3.1],
  Oignon: [0.8, 2.9],
  "Patate douce": [1.0, 4.0],
  Maïs: [1.1, 3.9],
  "Pomme de terre": [1.1, 3.9],
  Chou: [1.2, 4.6],
  Tomate: [1.7, 5.0],
  Riz: [2.0, 4.8],
  Arachide: [2.1, 3.3],
  Sorgho: [4.5, 6.7],
  Coton: [5.1, 12.0],
};

export const HORS_LIGNE_MIN = 15;

export function reserve(humiditeVol, typeSol) {
  const s = SOLS[typeSol] ?? SOLS.deckdior;
  if (typeof humiditeVol !== "number") return null;
  return Math.round(((humiditeVol - s.pf) / (s.cc - s.pf)) * 100);
}

export function rendement(culture, eauCe) {
  const c = CULTURES[culture];
  if (!c || typeof eauCe !== "number") return null;
  const [ce100, ce50] = c;
  if (eauCe <= ce100) return 100;
  return Math.max(0, Math.round(100 - (50 * (eauCe - ce100)) / (ce50 - ce100)));
}

// Classes FAO de l'eau d'irrigation.
export function classeEau(ce) {
  if (ce < 0.7) return { niveau: "bon", nom: "eau bonne", texte: "Convient à toutes les cultures." };
  if (ce <= 3) return { niveau: "attention", nom: "restriction modérée", texte: "Choisir des cultures tolérantes et arroser un peu plus pour chasser le sel." };
  if (ce < 10) return { niveau: "alerte", nom: "restriction forte", texte: "Cultures très tolérantes seulement." };
  return { niveau: "alerte", nom: "eau saumâtre", texte: "Inutilisable pour l'irrigation." };
}

const n = (v) => typeof v === "number" && Number.isFinite(v);
const fr = (v, d = 1) => v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });

// Analyse la dernière mesure d'un boîtier. Renvoie une liste de conseils, du plus urgent au moins urgent.
// niveau : "alerte" | "attention" | "bon" | "info"
export function analyser(m, reglages, maintenant = Date.now()) {
  const conseils = [];
  const ajouter = (sujet, niveau, titre, texte) => conseils.push({ sujet, niveau, titre, texte });
  if (!m) return [{ sujet: "boîtier", niveau: "info", titre: "Aucune mesure reçue", texte: "Le boîtier n'a encore rien envoyé." }];

  const age = (maintenant - m.t) / 60000;
  if (age > HORS_LIGNE_MIN) {
    ajouter("boîtier", "alerte", "Boîtier hors ligne", `Dernière mesure il y a ${Math.round(age)} min. Vérifier l'alimentation et la connexion.`);
  }

  const type = reglages?.type_sol ?? "deckdior";
  const s = SOLS[type] ?? SOLS.deckdior;
  const debut = reglages?.debut ?? s.debut;
  const fin = reglages?.fin ?? s.fin;
  const r = reserve(m.sol_humidite, type);
  const solSale = n(m.sol_ce) && m.sol_ce > 2000;
  const solAssezSale = n(m.sol_ce) && m.sol_ce > 1000;
  const phHors = n(m.sol_ph) && (m.sol_ph < 5.5 || m.sol_ph > 8.5);

  // 1. Arrosage
  if (r === null) {
    ajouter("arrosage", "alerte", "Capteur de sol muet", "Pas d'humidité mesurée : l'arrosage automatique est coupé.");
  } else if (m.vanne) {
    ajouter("arrosage", "info", "Arrosage en cours", `Réserve en eau ${r} %, arrêt prévu à ${fin} %.`);
  } else if (r < 20) {
    ajouter("arrosage", "alerte", "Stress hydrique", `Réserve en eau ${r} % : les plantes souffrent. Arroser sans attendre.`);
  } else if (r < debut) {
    ajouter("arrosage", "attention", "Arrosage nécessaire", `Réserve en eau ${r} %, sous le seuil de ${debut} %.`);
  } else if (r > 105) {
    ajouter("arrosage", "attention", "Sol saturé", `Réserve ${r} % : ne pas arroser, les racines manquent d'air. Vérifier le drainage.`);
  } else {
    ajouter("arrosage", "bon", "Pas besoin d'arroser", `Réserve en eau ${r} % (arrosage sous ${debut} %).`);
  }

  // 2. Eau du réservoir
  if (n(m.eau_ce)) {
    const c = classeEau(m.eau_ce);
    const culture = reglages?.culture;
    const rd = culture ? rendement(culture, m.eau_ce) : null;
    const suite = rd !== null ? ` Rendement attendu (${culture.toLowerCase()}) : ${rd} %.` : "";
    ajouter("eau", c.niveau, `Eau à ${fr(m.eau_ce, 2)} mS/cm : ${c.nom}`, `${c.texte}${suite}`);
  }
  if (n(m.eau_ph) && (m.eau_ph < 6.5 || m.eau_ph > 8.4)) {
    ajouter(
      "eau",
      "attention",
      `pH de l'eau ${fr(m.eau_ph)}`,
      "Hors de la plage normale (6,5 à 8,4) : risque de bouchage des goutteurs et d'effet sur le sol.",
    );
  }

  // 3. Sol
  if (solSale) {
    ajouter("sol", "alerte", "Sol salé", `${m.sol_ce} µS/cm : lessiver avec une eau douce si possible, et ne pas ajouter d'engrais.`);
  } else if (solAssezSale) {
    ajouter("sol", "attention", "Salinité du sol élevée", `${m.sol_ce} µS/cm : fractionner l'engrais en petites doses.`);
  }
  if (n(m.sol_ph)) {
    if (m.sol_ph < 5.5)
      ajouter(
        "sol",
        "alerte",
        `Sol acide (pH ${fr(m.sol_ph)})`,
        "Les engrais sont mal absorbés. Un amendement calcaire (chaux agricole) se raisonne avec un technicien.",
      );
    else if (m.sol_ph > 8.5)
      ajouter("sol", "alerte", `Sol très alcalin (pH ${fr(m.sol_ph)})`, "Possible excès de sodium : faire analyser le sol avant tout apport.");
    else if (m.sol_ph > 7.5)
      ajouter(
        "sol",
        "attention",
        `Sol alcalin (pH ${fr(m.sol_ph)})`,
        "Fer, zinc et phosphore deviennent moins disponibles. La matière organique (compost) aide.",
      );
  }

  // 4. Engrais : le capteur peut dire quand ne pas en mettre, pas combien en mettre.
  if (solSale || phHors) {
    ajouter(
      "engrais",
      "attention",
      "Pas d'engrais pour l'instant",
      solSale ? "Le sol est déjà salé : l'engrais, qui est un sel, ferait baisser la production." : "Corriger d'abord le pH : sinon l'engrais est perdu.",
    );
  } else if (r !== null && r < debut && !m.vanne) {
    ajouter("engrais", "info", "Arroser avant l'engrais", "Un engrais apporté sur sol sec brûle les racines.");
  } else {
    ajouter("engrais", "info", "Dose d'engrais", "Les valeurs N, P, K du capteur sont indicatives. Pour la dose, se fier à une analyse de sol en laboratoire.");
  }

  const ordre = { alerte: 0, attention: 1, info: 2, bon: 3 };
  return conseils.sort((a, b) => ordre[a.niveau] - ordre[b.niveau]);
}
