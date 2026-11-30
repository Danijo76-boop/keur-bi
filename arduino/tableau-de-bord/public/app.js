// Tableau de bord : lit les mesures sur le serveur (ou simule une parcelle si aucun serveur ne répond),
// dessine les courbes, calcule les conseils et envoie les ordres d'arrosage.
import { SOLS, CULTURES, reserve, analyser, classeEau, HORS_LIGNE_MIN } from "./conseils.js";
import { creerParcelle, historique, REGLAGES_DEMO } from "./demo.js";

const $ = (id) => document.getElementById(id);
const FUSEAU = "Africa/Dakar";
const heureFr = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU });
const jourFr = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: FUSEAU });
const nombre = (v, d = 1) => (typeof v === "number" ? v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–");
const echap = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const etat = { mode: null, boitiers: [], id: null, mesures: [], heures: 48, parcelle: null, ordresDemo: [] };

// ---------- Accès aux données : serveur réel ou parcelle simulée ----------

function cleAdmin() {
  try {
    return localStorage.getItem("cle-admin") ?? "";
  } catch (_e) {
    return "";
  }
}

async function api(chemin, options = {}) {
  const rep = await fetch(chemin, { ...options, headers: { "Content-Type": "application/json", "X-Cle-Admin": cleAdmin(), ...(options.headers ?? {}) } });
  const corps = await rep.json().catch(() => ({}));
  if (!rep.ok) throw Object.assign(new Error(corps.erreur ?? `erreur ${rep.status}`), { statut: rep.status });
  return corps;
}

async function charger() {
  if (etat.mode === "demo") return chargerDemo();
  try {
    etat.boitiers = await api("/api/boitiers");
    if (!Array.isArray(etat.boitiers) || !etat.boitiers.length) throw new Error("aucun boîtier");
    etat.mode = "serveur";
    if (!etat.boitiers.some((b) => b.id === etat.id)) etat.id = etat.boitiers[0].id;
    etat.mesures = await api(`/api/boitiers/${encodeURIComponent(etat.id)}/mesures?heures=${etat.heures}`);
  } catch (e) {
    if (etat.mode === "serveur") return afficherLiaison(false, e.message);
    demarrerDemo();
  }
  dessiner();
}

function demarrerDemo() {
  etat.mode = "demo";
  $("bandeau-demo").hidden = false;
  const { mesures, parcelle } = historique({ heures: 168, parcelle: creerParcelle({ reglages: { ...REGLAGES_DEMO } }) });
  etat.parcelle = parcelle;
  etat.tout = mesures;
  let minute = mesures.at(-1).t;
  let compte = 0;
  // La simulation continue en direct : une minute de champ toutes les 1,5 seconde.
  setInterval(() => {
    minute += 60e3;
    parcelle.minute(minute, etat.ordresDemo.splice(0));
    if (++compte % 5 === 0 || parcelle.etat.vanne !== etat.tout.at(-1).vanne) {
      etat.tout.push(parcelle.mesure(minute));
      chargerDemo();
      dessiner();
    }
  }, 1500);
  chargerDemo();
}

function chargerDemo() {
  const fin = etat.tout.at(-1).t;
  etat.mesures = etat.tout.filter((m) => m.t >= fin - etat.heures * 3600e3);
  etat.boitiers = [{ id: "demo", nom: "Parcelle de démonstration", reglages: etat.parcelle.reglages, derniere: etat.tout.at(-1), ordres_en_attente: [] }];
  etat.id = "demo";
}

const boitier = () => etat.boitiers.find((b) => b.id === etat.id);
const maintenant = () => (etat.mode === "demo" ? etat.tout.at(-1).t + 60e3 : Date.now());

// ---------- Courbes ----------

const ICONES = {
  alerte: '<path d="M9 2 17 16H1z" fill="var(--alerte)"/><path d="M9 7v4M9 13.2v.1" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
  attention: '<circle cx="9" cy="9" r="8" fill="var(--attention)"/><path d="M9 5v5M9 12.6v.1" stroke="#17211a" stroke-width="2" stroke-linecap="round"/>',
  bon: '<circle cx="9" cy="9" r="8" fill="var(--bon)"/><path d="m5.5 9.2 2.4 2.4 4.6-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
  info: '<circle cx="9" cy="9" r="8" fill="var(--eau)"/><path d="M9 8v5M9 5.2v.1" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
};
const icone = (niveau) => `<svg class="ico" viewBox="0 0 18 18" aria-hidden="true">${ICONES[niveau]}</svg>`;

function graduations(min, max, nb = 4) {
  const brut = (max - min) / nb;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= brut);
  const res = [];
  for (let v = Math.ceil(min / pas) * pas; v <= max + 1e-9; v += pas) res.push(Math.round(v * 1e6) / 1e6);
  return res;
}

// Courbe(s) dans un conteneur .fig, redessinée à chaque changement de taille, avec réticule et bulle au survol.
const observateurs = new Map();
function courbe(el, o) {
  const dessin = () => {
    const W = el.clientWidth;
    const H = el.clientHeight;
    const g = { gauche: 42, droite: o.etiquettesDroite ? 70 : 14, haut: 10, bas: o.barres ? 40 : 26 };
    const t0 = maintenant() - etat.heures * 3600e3;
    const t1 = maintenant();
    const X = (t) => g.gauche + ((t - t0) / (t1 - t0)) * (W - g.gauche - g.droite);
    const Y = (v) => g.haut + (1 - (v - o.min) / (o.max - o.min)) * (H - g.haut - g.bas);
    const bas = H - g.bas;
    let s = "";
    const points = (serie) => serie.valeurs.filter((p) => typeof p.v === "number" && p.t >= t0);
    const trace = (pts) => {
      let d = "";
      pts.forEach((p, i) => {
        const coupure = i === 0 || p.t - pts[i - 1].t > 20 * 60e3; // trou = boîtier hors ligne
        d += `${coupure ? "M" : "L"}${X(p.t).toFixed(1)},${Y(Math.min(o.max, Math.max(o.min, p.v))).toFixed(1)}`;
      });
      return d;
    };
    for (const serie of o.series.filter((x) => x.aire)) {
      const pts = points(serie);
      if (pts.length) s += `<path d="${trace(pts)}L${X(pts.at(-1).t)},${bas}L${X(pts[0].t)},${bas}Z" fill="var(--eau-fond)"/>`;
    }
    for (const z of o.zones ?? [])
      s += `<rect x="${g.gauche}" width="${W - g.gauche - g.droite}" y="${Y(z.a)}" height="${Y(z.de) - Y(z.a)}" fill="${z.couleur}" opacity="${z.opacite ?? 1}"/>`;
    for (const v of graduations(o.min, o.max)) {
      s += `<line x1="${g.gauche}" x2="${W - g.droite}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/>`;
      s += `<text x="${g.gauche - 8}" y="${Y(v) + 4}" text-anchor="end">${nombre(v, o.decimales ?? 0)}</text>`;
    }
    // Graduations du temps : à heures rondes, plus espacées sur petit écran.
    const pasH = etat.heures <= 24 ? (W < 520 ? 6 : 3) : etat.heures <= 48 ? (W < 520 ? 12 : 6) : 24;
    const debutTick = Math.ceil(t0 / (pasH * 3600e3)) * pasH * 3600e3;
    for (let t = debutTick; t <= t1; t += pasH * 3600e3) {
      const minuit = new Date(t).getUTCHours() === 0;
      s += `<line x1="${X(t)}" x2="${X(t)}" y1="${g.haut}" y2="${bas}" stroke="var(--rule)" stroke-dasharray="${minuit ? "" : "2 4"}"/>`;
      s += `<text x="${X(t)}" y="${H - (o.barres ? 2 : 4)}" text-anchor="middle">${minuit || pasH >= 24 ? jourFr.format(t) : heureFr.format(t).replace(":00", " h")}</text>`;
    }
    for (const l of o.seuils ?? []) {
      s += `<line x1="${g.gauche}" x2="${W - g.droite}" y1="${Y(l.v)}" y2="${Y(l.v)}" stroke="${l.couleur ?? "var(--ink2)"}" stroke-dasharray="5 4" stroke-width="1.5"/>`;
      if (o.etiquettesDroite) s += `<text x="${W - g.droite + 6}" y="${Y(l.v) + 4}">${echap(l.texte)}</text>`;
    }
    if (o.barres) {
      // Périodes de vanne ouverte, en pied de graphique.
      const m = o.barres;
      for (let i = 0; i < m.length; i++) {
        if (!m[i].vanne) continue;
        const fin = m[i + 1]?.t ?? m[i].t + 5 * 60e3;
        s += `<rect x="${X(m[i].t)}" y="${bas + 4}" width="${Math.max(3, X(fin) - X(m[i].t))}" height="10" rx="2" fill="var(--bon)"/>`;
      }
    }
    for (const serie of o.series) {
      const pts = points(serie);
      s += `<path d="${trace(pts)}" fill="none" stroke="${serie.couleur}" stroke-width="2" stroke-linejoin="round"/>`;
      if (pts.length) s += `<circle cx="${X(pts.at(-1).t)}" cy="${Y(pts.at(-1).v)}" r="4" fill="${serie.couleur}" stroke="var(--panel)" stroke-width="2"/>`;
    }
    s += `<line class="reticule" y1="${g.haut}" y2="${bas}" stroke="var(--ink)" stroke-width="1" visibility="hidden"/>`;
    el.innerHTML = `<svg role="img" aria-label="${echap(o.titre)}">${s}</svg><div class="bulle" hidden></div>`;

    const svg = el.querySelector("svg");
    const bulle = el.querySelector(".bulle");
    const ret = el.querySelector(".reticule");
    const ref = o.series[0].valeurs.filter((p) => p.t >= t0);
    svg.onpointermove = (ev) => {
      const r = svg.getBoundingClientRect();
      const x = ev.clientX - r.left;
      if (!ref.length || x < g.gauche || x > W - g.droite) return svg.onpointerleave();
      const t = t0 + ((x - g.gauche) / (W - g.gauche - g.droite)) * (t1 - t0);
      let i = 0;
      while (i < ref.length - 1 && Math.abs(ref[i + 1].t - t) < Math.abs(ref[i].t - t)) i++;
      const p = ref[i];
      ret.setAttribute("x1", X(p.t));
      ret.setAttribute("x2", X(p.t));
      ret.setAttribute("visibility", "visible");
      bulle.hidden = false;
      bulle.innerHTML = `${jourFr.format(p.t)} ${heureFr.format(p.t)}<br>${o.bulle(p.t)}`;
      const bx = X(p.t) + 12 + bulle.offsetWidth > W ? X(p.t) - bulle.offsetWidth - 12 : X(p.t) + 12;
      bulle.style.left = `${Math.max(0, bx)}px`;
      bulle.style.top = `${g.haut}px`;
    };
    svg.onpointerleave = () => {
      ret.setAttribute("visibility", "hidden");
      bulle.hidden = true;
    };
  };
  if (!observateurs.has(el)) {
    const ro = new ResizeObserver(() => observateurs.get(el)());
    ro.observe(el);
  }
  observateurs.set(el, dessin);
  dessin();
}

// ---------- Rendu ----------

function afficherLiaison(enLigne, texte) {
  $("liaison").classList.toggle("off", !enLigne);
  $("liaison-texte").textContent = texte;
}

function dessiner() {
  const b = boitier();
  const R = b.reglages;
  const m = etat.mesures;
  const d = b.derniere;
  const sol = SOLS[R.type_sol] ?? SOLS.deckdior;
  const conseils = analyser(d, R, maintenant());
  const arrosage = conseils.find((c) => c.sujet === "arrosage");

  // Bandeau
  $("nom-parcelle").textContent = b.nom;
  const choix = $("choix-boitier");
  choix.hidden = etat.boitiers.length < 2;
  choix.innerHTML = etat.boitiers.map((x) => `<option value="${echap(x.id)}"${x.id === etat.id ? " selected" : ""}>${echap(x.nom)}</option>`).join("");
  $("verdict").textContent = arrosage ? arrosage.titre : "Aucune mesure";
  const r = d ? reserve(d.sol_humidite, R.type_sol) : null;
  $("sous").textContent = `${R.culture} sur sol ${sol.nom.toLowerCase()}, réserve en eau ${r ?? "–"} %, arrosage sous ${R.debut} %.`;
  if (d) {
    const age = Math.round((maintenant() - d.t) / 60000);
    afficherLiaison(age <= HORS_LIGNE_MIN, age <= 1 ? "mesure à l'instant" : `dernière mesure il y a ${age} min (${heureFr.format(d.t)})`);
  } else afficherLiaison(false, "aucune mesure reçue");

  // Courbe principale
  const valeursReserve = m.map((x) => ({ t: x.t, v: reserve(x.sol_humidite, R.type_sol) }));
  courbe($("g-reserve"), {
    titre: "Réserve en eau du sol",
    min: 0,
    max: 120,
    etiquettesDroite: true,
    zones: [{ de: 0, a: R.debut, couleur: "var(--attention)", opacite: 0.14 }],
    seuils: [
      { v: R.debut, texte: `arroser ${R.debut} %` },
      { v: R.fin, texte: `arrêter ${R.fin} %` },
    ],
    barres: m,
    series: [{ valeurs: valeursReserve, couleur: "var(--eau)", aire: true }],
    bulle: (t) => {
      const x = m.find((y) => y.t === t);
      return `<b>${reserve(x.sol_humidite, R.type_sol)} %</b> de réserve<br>${nombre(x.sol_humidite)} % d'eau en volume<br>vanne ${x.vanne ? "ouverte" : "fermée"}`;
    },
  });

  // Petites courbes
  const maxCe = Math.max(3.5, ...m.map((x) => x.eau_ce ?? 0)) * 1.05;
  courbe($("g-eau"), {
    titre: "Salinité de l'eau",
    min: 0,
    max: maxCe,
    decimales: 1,
    zones: [
      { de: 0.7, a: 3, couleur: "var(--attention)", opacite: 0.14 },
      { de: 3, a: maxCe, couleur: "var(--alerte)", opacite: 0.12 },
    ],
    series: [{ valeurs: m.map((x) => ({ t: x.t, v: x.eau_ce })), couleur: "var(--eau)" }],
    bulle: (t) => `<b>${nombre(m.find((y) => y.t === t).eau_ce, 2)}</b> mS/cm`,
  });
  const ces = m.map((x) => x.sol_ce).filter((v) => typeof v === "number");
  courbe($("g-solce"), {
    titre: "Salinité du sol",
    min: 0,
    max: Math.max(1200, ...ces) * 1.1,
    zones: [{ de: 1000, a: Math.max(1200, ...ces) * 1.1, couleur: "var(--attention)", opacite: 0.14 }],
    series: [{ valeurs: m.map((x) => ({ t: x.t, v: x.sol_ce })), couleur: "var(--sol)" }],
    bulle: (t) => `<b>${m.find((y) => y.t === t).sol_ce ?? "–"}</b> µS/cm`,
  });
  courbe($("g-ph"), {
    titre: "pH de l'eau et du sol",
    min: 4,
    max: 10,
    zones: [{ de: 6, a: 7.5, couleur: "var(--bon)", opacite: 0.1 }],
    series: [
      { valeurs: m.map((x) => ({ t: x.t, v: x.eau_ph })), couleur: "var(--eau)" },
      { valeurs: m.map((x) => ({ t: x.t, v: x.sol_ph })), couleur: "var(--sol)" },
    ],
    bulle: (t) => {
      const x = m.find((y) => y.t === t);
      return `eau <b>${nombre(x.eau_ph)}</b><br>sol <b>${nombre(x.sol_ph)}</b>`;
    },
  });

  // Arrosage
  const ouverte = Boolean(d?.vanne);
  $("vanne").classList.toggle("ouverte", ouverte);
  $("vanne-etat").textContent = ouverte ? "Vanne ouverte" : "Vanne fermée";
  const libelles = {
    repos: "en attente",
    arrosage: "impulsion d'arrosage",
    infiltration: "pause d'infiltration",
    bloque: "arrosage bloqué",
    pause: "arrêté à la main",
  };
  $("vanne-detail").textContent = d?.etat ? `${libelles[d.etat] ?? d.etat}${d.motif ? " : " + d.motif : ""}` : "";
  const attente = b.ordres_en_attente?.[0];
  if (attente) $("message-ordre").textContent = `Ordre « ${attente.action} » en attente : transmis au prochain envoi du boîtier.`;

  // Conseils
  $("conseils").innerHTML = conseils.map((c) => `<li>${icone(c.niveau)}<strong>${echap(c.titre)}</strong><p>${echap(c.texte)}</p></li>`).join("");

  // Tuiles
  const statut = (niveau, texte) => `<span class="statut">${icone(niveau)}${echap(texte)}</span>`;
  const tuile = (nom, val, unite, st) => `<div class="tuile"><div class="nom">${nom}</div><div class="val">${val}<small>${unite}</small></div>${st}</div>`;
  const ce = d?.eau_ce;
  const ceClasse = typeof ce === "number" ? classeEau(ce) : null;
  const phSol = d?.sol_ph;
  $("tuiles").innerHTML = [
    tuile("Réserve en eau du sol", r ?? "–", "%", r === null ? "" : r < R.debut ? statut("attention", "à arroser") : statut("bon", "suffisante")),
    tuile("Salinité de l'eau", nombre(ce, 2), "mS/cm", ceClasse ? statut(ceClasse.niveau, ceClasse.nom) : ""),
    tuile(
      "pH de l'eau",
      nombre(d?.eau_ph),
      "",
      typeof d?.eau_ph === "number" ? (d.eau_ph < 6.5 || d.eau_ph > 8.4 ? statut("attention", "hors plage") : statut("bon", "normal")) : "",
    ),
    tuile(
      "Salinité du sol",
      d?.sol_ce ?? "–",
      "µS/cm",
      typeof d?.sol_ce === "number"
        ? d.sol_ce > 2000
          ? statut("alerte", "sol salé")
          : d.sol_ce > 1000
            ? statut("attention", "élevée")
            : statut("bon", "faible")
        : "",
    ),
    tuile(
      "pH du sol",
      nombre(phSol),
      "",
      typeof phSol === "number"
        ? phSol < 5.5 || phSol > 8.5
          ? statut("alerte", "à corriger")
          : phSol < 6 || phSol > 7.5
            ? statut("attention", "à surveiller")
            : statut("bon", "favorable")
        : "",
    ),
    tuile("Température du sol", nombre(d?.sol_temp), "°C", typeof d?.sol_temp === "number" && d.sol_temp > 35 ? statut("attention", "chaud") : ""),
  ].join("");

  // N, P, K
  $("npk").innerHTML = [
    ["Azote (N)", d?.sol_n],
    ["Phosphore (P)", d?.sol_p],
    ["Potassium (K)", d?.sol_k],
  ]
    .map(([nom, v]) => `<div>${nom}<b>${v ?? "–"}<small>mg/kg</small></b></div>`)
    .join("");

  remplirReglages(R);

  // Tableau (les 48 mesures les plus récentes)
  const lignes = m.slice(-48).reverse();
  $("tableau").innerHTML =
    "<thead><tr><th>Heure</th><th>Réserve %</th><th>Eau mS/cm</th><th>pH eau</th><th>Sol µS/cm</th><th>pH sol</th><th>Vanne</th></tr></thead><tbody>" +
    lignes
      .map(
        (x) =>
          `<tr><td>${jourFr.format(x.t)} ${heureFr.format(x.t)}</td><td>${reserve(x.sol_humidite, R.type_sol) ?? "–"}</td><td>${nombre(x.eau_ce, 2)}</td><td>${nombre(x.eau_ph)}</td><td>${x.sol_ce ?? "–"}</td><td>${nombre(x.sol_ph)}</td><td>${x.vanne ? "ouverte" : ""}</td></tr>`,
      )
      .join("") +
    "</tbody>";
}

// ---------- Réglages ----------

let reglagesEnCours = false;
function remplirReglages(R, forcer = false) {
  if (reglagesEnCours && !forcer) return; // ne pas écraser une saisie en cours
  $("r-sol").innerHTML = Object.entries(SOLS)
    .map(([k, s]) => `<option value="${k}"${k === R.type_sol ? " selected" : ""}>${s.nom}</option>`)
    .join("");
  $("r-culture").innerHTML = Object.keys(CULTURES)
    .map((c) => `<option${c === R.culture ? " selected" : ""}>${c}</option>`)
    .join("");
  $("r-debut").value = R.debut;
  $("r-fin").value = R.fin;
  $("r-impulsion").value = R.impulsion_min;
  $("r-pause").value = R.pause_min;
  $("r-sale").checked = R.bloquer_eau_salee !== false;
}

$("form-reglages").addEventListener("input", () => (reglagesEnCours = true));
$("r-defaut").addEventListener("click", () => {
  const s = SOLS[$("r-sol").value];
  $("r-debut").value = s.debut;
  $("r-fin").value = s.fin;
  $("r-impulsion").value = s.impulsion_min;
  $("r-pause").value = s.pause_min;
  reglagesEnCours = true;
});

$("form-reglages").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const r = {
    type_sol: $("r-sol").value,
    culture: $("r-culture").value,
    debut: Number($("r-debut").value),
    fin: Number($("r-fin").value),
    impulsion_min: Number($("r-impulsion").value),
    pause_min: Number($("r-pause").value),
    bloquer_eau_salee: $("r-sale").checked,
  };
  const msg = $("message-reglages");
  if (r.fin < r.debut + 5) return (msg.textContent = "Le seuil d'arrêt doit dépasser le seuil de départ d'au moins 5 points.");
  try {
    if (etat.mode === "demo") Object.assign(etat.parcelle.reglages, r);
    else await api(`/api/boitiers/${encodeURIComponent(etat.id)}/reglages`, { method: "PUT", body: JSON.stringify(r) });
    reglagesEnCours = false;
    msg.textContent = etat.mode === "demo" ? "Réglages appliqués à la simulation." : "Réglages enregistrés : le boîtier les recevra à son prochain envoi.";
    await charger();
  } catch (e) {
    msg.textContent = e.statut === 401 ? "Clé d'administration requise (voir le panneau Arrosage)." : `Échec : ${e.message}`;
    if (e.statut === 401) $("form-cle").hidden = false;
  }
});

// ---------- Ordres ----------

async function ordre(action) {
  const msg = $("message-ordre");
  try {
    if (etat.mode === "demo") {
      etat.ordresDemo.push(action);
      msg.textContent = action === "arroser" ? "Arrosage lancé sur la simulation." : "Arrosage arrêté, automatique suspendu 1 heure.";
      return;
    }
    await api(`/api/boitiers/${encodeURIComponent(etat.id)}/ordres`, { method: "POST", body: JSON.stringify({ action }) });
    msg.textContent = "Ordre envoyé : le boîtier l'appliquera à son prochain envoi (sous 2 minutes).";
    await charger();
  } catch (e) {
    if (e.statut === 401) {
      $("form-cle").hidden = false;
      msg.textContent = "Entrez la clé d'administration affichée au premier lancement du serveur.";
    } else msg.textContent = `Échec : ${e.message}`;
  }
}

$("btn-arroser").addEventListener("click", () => ordre("arroser"));
$("btn-stop").addEventListener("click", () => ordre("stop"));
$("form-cle").addEventListener("submit", (ev) => {
  ev.preventDefault();
  try {
    localStorage.setItem("cle-admin", $("cle").value.trim());
  } catch (_e) {
    // stockage indisponible : la clé ne sera pas retenue
  }
  $("form-cle").hidden = true;
  $("message-ordre").textContent = "Clé enregistrée sur cet appareil. Relancez l'action.";
});

document.querySelectorAll(".periodes button").forEach((bt) =>
  bt.addEventListener("click", async () => {
    etat.heures = Number(bt.dataset.h);
    document.querySelectorAll(".periodes button").forEach((x) => x.setAttribute("aria-pressed", String(x === bt)));
    await charger();
  }),
);
$("choix-boitier").addEventListener("change", async (ev) => {
  etat.id = ev.target.value;
  await charger();
});

await charger();
setInterval(() => etat.mode === "serveur" && charger(), 30000);
