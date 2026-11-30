// Vérifications du serveur et des conseils : node --test verifications.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { analyser, reserve, rendement } from "./public/conseils.js";

let dossier, serveur, base, cleBoitier;
const CLE_ADMIN = "cle-admin-de-test";

before(async () => {
  dossier = await mkdtemp(path.join(tmpdir(), "agri-"));
  process.env.DOSSIER_DONNEES = dossier;
  process.env.CLE_ADMIN = CLE_ADMIN;
  const { demarrer } = await import("./serveur.mjs");
  const r = await demarrer({ port: 0 });
  serveur = r.serveur;
  cleBoitier = r.cles.cleBoitier;
  base = `http://localhost:${r.port}`;
});

after(async () => {
  serveur.close();
  await rm(dossier, { recursive: true, force: true });
});

const appel = (chemin, { methode = "GET", corps, entetes = {} } = {}) =>
  fetch(base + chemin, { method: methode, headers: { "Content-Type": "application/json", ...entetes }, body: corps && JSON.stringify(corps) });
const boitier = (corps, cle = cleBoitier) => appel("/api/mesures", { methode: "POST", corps, entetes: { Authorization: `Bearer ${cle}` } });

test("un boîtier sans clé valable est refusé", async () => {
  assert.equal((await boitier({ eau_ce: 1 }, "mauvaise")).status, 401);
  assert.equal((await appel("/api/mesures", { methode: "POST", corps: {} })).status, 401);
});

test("une mesure est enregistrée, nettoyée, et le boîtier reçoit ses réglages", async () => {
  const rep = await boitier({ eau_ce: 1.2, sol_humidite: 18.5, sol_ph: 99, vanne: false, etat: "repos", pirate: "x" });
  assert.equal(rep.status, 200);
  const { reglages, ordres } = await rep.json();
  assert.equal(reglages.type_sol, "deckdior");
  assert.equal(reglages.pf, 11);
  assert.equal(reglages.cc, 24);
  assert.deepEqual(ordres, []);
  const mesures = await (await appel("/api/boitiers/parcelle-1/mesures?heures=1")).json();
  const m = mesures.at(-1);
  assert.equal(m.eau_ce, 1.2);
  assert.equal(m.sol_ph, undefined, "pH 99 hors limites : ignoré");
  assert.equal(m.pirate, undefined);
});

test("les ordres demandent la clé d'administration et ne sont livrés qu'une fois", async () => {
  assert.equal((await appel("/api/boitiers/parcelle-1/ordres", { methode: "POST", corps: { action: "arroser" } })).status, 401);
  const admin = { "X-Cle-Admin": CLE_ADMIN };
  assert.equal((await appel("/api/boitiers/parcelle-1/ordres", { methode: "POST", corps: { action: "inonder" }, entetes: admin })).status, 400);
  assert.equal((await appel("/api/boitiers/parcelle-1/ordres", { methode: "POST", corps: { action: "arroser" }, entetes: admin })).status, 200);
  assert.deepEqual((await (await boitier({ eau_ce: 1 })).json()).ordres, ["arroser"]);
  assert.deepEqual((await (await boitier({ eau_ce: 1 })).json()).ordres, []);
});

test("les réglages sont validés", async () => {
  const admin = { "X-Cle-Admin": CLE_ADMIN };
  const mettre = (corps) => appel("/api/boitiers/parcelle-1/reglages", { methode: "PUT", corps, entetes: admin });
  assert.equal((await mettre({ type_sol: "lune" })).status, 400);
  assert.equal((await mettre({ debut: 60, fin: 62 })).status, 400);
  assert.equal((await mettre({ debut: 2.5 })).status, 400);
  const ok = await mettre({ type_sol: "dior", culture: "Oignon", debut: 55, fin: 95 });
  assert.equal(ok.status, 200);
  const { reglages } = await (await boitier({})).json();
  assert.equal(reglages.culture, "Oignon");
  assert.equal(reglages.pf, 4);
});

test("le serveur ne sert que les fichiers du dossier public", async () => {
  assert.equal((await appel("/")).status, 200);
  assert.equal((await appel("/..%2Fserveur.mjs")).status, 404);
  assert.equal((await appel("/../donnees/config.json")).status, 404);
});

test("conseils : réserve en eau et rendement", () => {
  assert.equal(reserve(4, "dior"), 0);
  assert.equal(reserve(12, "dior"), 100);
  assert.equal(rendement("Tomate", 1.0), 100);
  assert.equal(rendement("Tomate", 5.0), 50);
});

test("conseils : arrosage, eau salée et engrais", () => {
  const t = Date.now();
  const reglages = { type_sol: "dior", culture: "Oignon", debut: 55, fin: 95 };
  const sec = analyser({ t, sol_humidite: 6, eau_ce: 0.5 }, reglages, t);
  assert.equal(sec.find((c) => c.sujet === "arrosage").titre, "Arrosage nécessaire");
  assert.equal(sec.find((c) => c.sujet === "engrais").titre, "Arroser avant l'engrais");

  const sale = analyser({ t, sol_humidite: 10, eau_ce: 4.5, sol_ce: 2500, sol_ph: 6.5 }, reglages, t);
  assert.equal(sale[0].niveau, "alerte");
  assert.ok(sale.some((c) => c.sujet === "eau" && c.niveau === "alerte"));
  assert.equal(sale.find((c) => c.sujet === "engrais").titre, "Pas d'engrais pour l'instant");

  const ancien = analyser({ t: t - 60 * 60e3, sol_humidite: 10 }, reglages, t);
  assert.equal(ancien[0].titre, "Boîtier hors ligne");
});
