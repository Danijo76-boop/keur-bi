// Serveur du tableau de bord agricole : reçoit les mesures des boîtiers, les enregistre,
// renvoie à chaque boîtier ses réglages et ses ordres, et sert le tableau de bord.
// Aucune dépendance : node serveur.mjs
//
//   node serveur.mjs                       démarre (crée la configuration au premier lancement)
//   node serveur.mjs ajouter <id> "<nom>"  ajoute un boîtier et affiche sa clé

import http from "node:http";
import { readFile, writeFile, appendFile, mkdir, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SOLS, CULTURES } from "./public/conseils.js";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const DOSSIER = process.env.DOSSIER_DONNEES ?? path.join(ICI, "donnees");
const PUBLIC = path.join(ICI, "public");
const FICHIER_CONFIG = path.join(DOSSIER, "config.json");
const RETENTION_MS = 30 * 24 * 3600e3;
const TAILLE_MAX = 16 * 1024;

// Valeurs acceptées et bornes plausibles (le reste est ignoré).
const CHAMPS = {
  eau_ce: [0, 100],
  eau_ph: [0, 14],
  eau_temp: [-10, 70],
  sol_humidite: [0, 100],
  sol_temp: [-10, 80],
  sol_ce: [0, 20000],
  sol_ph: [0, 14],
  sol_n: [0, 5000],
  sol_p: [0, 5000],
  sol_k: [0, 5000],
  air_temp: [-20, 70],
  air_humidite: [0, 100],
};
const ETATS = new Set(["repos", "arrosage", "infiltration", "bloque", "pause"]);
const ACTIONS = new Set(["arroser", "stop"]);

const empreinte = (cle) => createHash("sha256").update(String(cle)).digest("hex");
const nouvelleCle = () => randomBytes(18).toString("base64url");
const egal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function reglagesParDefaut(type = "deckdior") {
  const s = SOLS[type];
  return { type_sol: type, culture: "Tomate", debut: s.debut, fin: s.fin, impulsion_min: s.impulsion_min, pause_min: s.pause_min, bloquer_eau_salee: true };
}

// ---------- Stockage ----------

let config;
const mesures = new Map(); // id -> mesures triées par date

async function enregistrerConfig() {
  const tmp = FICHIER_CONFIG + ".tmp";
  await writeFile(tmp, JSON.stringify(config, null, 2));
  await rename(tmp, FICHIER_CONFIG);
}

async function chargerConfig() {
  await mkdir(DOSSIER, { recursive: true });
  if (existsSync(FICHIER_CONFIG)) {
    config = JSON.parse(await readFile(FICHIER_CONFIG, "utf8"));
    return null;
  }
  const cleAdmin = process.env.CLE_ADMIN ?? nouvelleCle();
  const cleBoitier = nouvelleCle();
  config = {
    admin: empreinte(cleAdmin),
    boitiers: { "parcelle-1": { nom: "Parcelle 1", cle: empreinte(cleBoitier), reglages: reglagesParDefaut(), ordres: [] } },
  };
  await enregistrerConfig();
  return { cleAdmin, cleBoitier };
}

const fichierMesures = (id) => path.join(DOSSIER, `mesures-${id}.jsonl`);

async function chargerMesures() {
  const limite = Date.now() - RETENTION_MS;
  for (const id of Object.keys(config.boitiers)) {
    const liste = [];
    if (existsSync(fichierMesures(id))) {
      for (const ligne of (await readFile(fichierMesures(id), "utf8")).split("\n")) {
        if (!ligne) continue;
        try {
          const m = JSON.parse(ligne);
          if (m.t >= limite) liste.push(m);
        } catch (_e) {
          // ligne abîmée (coupure de courant pendant l'écriture) : ignorée
        }
      }
    }
    mesures.set(
      id,
      liste.sort((a, b) => a.t - b.t),
    );
  }
}

async function ajouterMesure(id, m) {
  const liste = mesures.get(id) ?? [];
  liste.push(m);
  if (liste.length > 1 && liste.at(-2).t > m.t) liste.sort((a, b) => a.t - b.t);
  const limite = Date.now() - RETENTION_MS;
  while (liste.length && liste[0].t < limite) liste.shift();
  mesures.set(id, liste);
  await appendFile(fichierMesures(id), JSON.stringify(m) + "\n");
}

// ---------- Validation ----------

function nettoyerMesure(corps, maintenant) {
  const m = { t: maintenant };
  // Heure donnée par le boîtier (NTP) acceptée si plausible : utile pour renvoyer des mesures en retard.
  if (Number.isFinite(corps.t) && corps.t > maintenant - 7 * 24 * 3600e3 && corps.t < maintenant + 5 * 60e3) m.t = Math.round(corps.t);
  for (const [champ, [min, max]] of Object.entries(CHAMPS)) {
    const v = corps[champ];
    if (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max) m[champ] = v;
  }
  if (typeof corps.vanne === "boolean") m.vanne = corps.vanne;
  if (ETATS.has(corps.etat)) m.etat = corps.etat;
  if (typeof corps.motif === "string") m.motif = corps.motif.slice(0, 40);
  return m;
}

function validerReglages(r, actuels) {
  const s = { ...actuels };
  if (r.type_sol !== undefined) {
    if (!SOLS[r.type_sol]) return [null, "type_sol inconnu"];
    s.type_sol = r.type_sol;
  }
  if (r.culture !== undefined) {
    if (!CULTURES[r.culture]) return [null, "culture inconnue"];
    s.culture = r.culture;
  }
  const entier = (cle, min, max) => {
    if (r[cle] === undefined) return true;
    if (!Number.isInteger(r[cle]) || r[cle] < min || r[cle] > max) return false;
    s[cle] = r[cle];
    return true;
  };
  if (!entier("debut", 10, 90) || !entier("fin", 20, 110) || !entier("impulsion_min", 1, 30) || !entier("pause_min", 1, 120))
    return [null, "valeur hors limites"];
  if (s.fin < s.debut + 5) return [null, "le seuil d'arrêt doit dépasser le seuil de départ d'au moins 5 points"];
  if (r.bloquer_eau_salee !== undefined) s.bloquer_eau_salee = r.bloquer_eau_salee === true;
  return [s, null];
}

// ---------- HTTP ----------

function repondre(res, statut, donnees) {
  res.writeHead(statut, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(donnees));
}

function lireCorps(req) {
  return new Promise((ok, echec) => {
    let taille = 0;
    const morceaux = [];
    req.on("data", (c) => {
      taille += c.length;
      if (taille > TAILLE_MAX) {
        echec(Object.assign(new Error("trop volumineux"), { statut: 413 }));
        req.destroy();
      } else morceaux.push(c);
    });
    req.on("end", () => {
      try {
        ok(JSON.parse(Buffer.concat(morceaux).toString("utf8") || "{}"));
      } catch (_e) {
        echec(Object.assign(new Error("JSON invalide"), { statut: 400 }));
      }
    });
    req.on("error", echec);
  });
}

function boitierParCle(req) {
  const cle = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  if (!cle) return null;
  const h = empreinte(cle);
  return Object.entries(config.boitiers).find(([, b]) => egal(b.cle, h))?.[0] ?? null;
}

const estAdmin = (req) => egal(config.admin, empreinte(req.headers["x-cle-admin"] ?? ""));

function resume(id) {
  const b = config.boitiers[id];
  return { id, nom: b.nom, reglages: b.reglages, derniere: mesures.get(id)?.at(-1) ?? null, ordres_en_attente: b.ordres };
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" };

async function fichierStatique(res, chemin) {
  const relatif = chemin === "/" ? "index.html" : decodeURIComponent(chemin).replace(/^\/+/, "");
  const complet = path.resolve(PUBLIC, relatif);
  if (!complet.startsWith(PUBLIC + path.sep) || !existsSync(complet)) return repondre(res, 404, { erreur: "introuvable" });
  res.writeHead(200, { "Content-Type": TYPES[path.extname(complet)] ?? "application/octet-stream" });
  res.end(await readFile(complet));
}

async function router(req, res) {
  const url = new URL(req.url, "http://local");
  const p = url.pathname;
  const maintenant = Date.now();

  // Boîtier -> serveur
  if (req.method === "POST" && p === "/api/mesures") {
    const id = boitierParCle(req);
    if (!id) return repondre(res, 401, { erreur: "clé de boîtier inconnue" });
    const m = nettoyerMesure(await lireCorps(req), maintenant);
    await ajouterMesure(id, m);
    const b = config.boitiers[id];
    const ordres = b.ordres.map((o) => o.action);
    if (ordres.length) {
      b.ordres = [];
      await enregistrerConfig();
    }
    // Le boîtier reçoit aussi les caractéristiques du sol, pour calculer la réserve en eau sans Internet.
    const sol = SOLS[b.reglages.type_sol];
    return repondre(res, 200, { reglages: { ...b.reglages, pf: sol.pf, cc: sol.cc }, ordres, heure: maintenant });
  }

  // Tableau de bord -> serveur
  if (req.method === "GET" && p === "/api/boitiers") return repondre(res, 200, Object.keys(config.boitiers).map(resume));

  const route = p.match(/^\/api\/boitiers\/([\w-]+)\/(mesures|ordres|reglages)$/);
  if (route) {
    const [, id, quoi] = route;
    const b = config.boitiers[id];
    if (!b) return repondre(res, 404, { erreur: "boîtier inconnu" });

    if (req.method === "GET" && quoi === "mesures") {
      const heures = Math.min(24 * 30, Math.max(1, Number(url.searchParams.get("heures")) || 48));
      const depuis = maintenant - heures * 3600e3;
      return repondre(
        res,
        200,
        (mesures.get(id) ?? []).filter((m) => m.t >= depuis),
      );
    }
    if (!estAdmin(req)) return repondre(res, 401, { erreur: "clé d'administration requise" });

    if (req.method === "POST" && quoi === "ordres") {
      const { action } = await lireCorps(req);
      if (!ACTIONS.has(action)) return repondre(res, 400, { erreur: "action inconnue" });
      b.ordres = [{ action, t: maintenant }]; // le dernier ordre remplace le précédent
      await enregistrerConfig();
      return repondre(res, 200, resume(id));
    }
    if (req.method === "PUT" && quoi === "reglages") {
      const [r, erreur] = validerReglages(await lireCorps(req), b.reglages);
      if (erreur) return repondre(res, 400, { erreur });
      b.reglages = r;
      await enregistrerConfig();
      return repondre(res, 200, resume(id));
    }
  }

  if (req.method === "GET" && !p.startsWith("/api/")) return fichierStatique(res, p);
  return repondre(res, 404, { erreur: "introuvable" });
}

export async function demarrer({ port = PORT } = {}) {
  const cles = await chargerConfig();
  await chargerMesures();
  const serveur = http.createServer((req, res) =>
    router(req, res).catch((e) => {
      if (!res.headersSent) repondre(res, e.statut ?? 500, { erreur: e.statut ? e.message : "erreur interne" });
      if (!e.statut) console.error(e);
    }),
  );
  await new Promise((ok) => serveur.listen(port, ok));
  return { serveur, cles, port: serveur.address().port };
}

async function ajouter(id, nom) {
  await chargerConfig();
  if (!/^[\w-]{1,40}$/.test(id ?? "")) throw new Error("identifiant attendu : lettres, chiffres, - ou _");
  if (config.boitiers[id]) throw new Error(`le boîtier ${id} existe déjà`);
  const cle = nouvelleCle();
  config.boitiers[id] = { nom: nom || id, cle: empreinte(cle), reglages: reglagesParDefaut(), ordres: [] };
  await enregistrerConfig();
  console.log(`Boîtier ${id} ajouté. Clé à copier dans son config.h (elle ne sera plus affichée) :\n  ${cle}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "ajouter") {
    ajouter(process.argv[3], process.argv[4]).catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
  } else {
    const { cles, port } = await demarrer();
    console.log(`Tableau de bord : http://localhost:${port}`);
    if (cles) {
      console.log("\nPremier lancement. Notez ces clés, elles ne seront plus affichées :");
      console.log(`  Clé d'administration (tableau de bord) : ${cles.cleAdmin}`);
      console.log(`  Clé du boîtier « parcelle-1 »          : ${cles.cleBoitier}\n`);
    }
  }
}
