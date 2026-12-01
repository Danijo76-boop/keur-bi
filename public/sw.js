/* Service worker KEUR GUI : rend le site installable et utilisable avec un réseau faible.
   - Fichiers du site (scripts, styles, polices, icônes, photos) : servis depuis le cache, mis à jour en arrière-plan.
   - Pages : toujours demandées au réseau ; sans réseau, la dernière version vue ou la page « hors connexion ».
   - API, connexion, paiements : jamais mis en cache (données personnelles et montants toujours à jour). */
const VERSION = "keurgui-v2";
const STATIQUE = `${VERSION}-statique`;
const PAGES = `${VERSION}-pages`;
const HORS_LIGNE = "/hors-ligne.html";

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(PAGES)
      .then((c) => c.addAll([HORS_LIGNE, "/logo.png", "/icones/icone-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => !c.startsWith(VERSION)).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

const estStatique = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/icones/") ||
  url.pathname.startsWith("/_next/image") ||
  /\.(?:png|jpg|jpeg|webp|svg|woff2|ico)$/.test(url.pathname);

self.addEventListener("fetch", (e) => {
  const requete = e.request;
  if (requete.method !== "GET") return;
  const url = new URL(requete.url);
  if (url.origin !== self.location.origin) return;
  // Données, connexion, paiements : jamais depuis le cache.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/paiement")) return;

  if (estStatique(url)) {
    e.respondWith(
      caches.open(STATIQUE).then(async (cache) => {
        const enCache = await cache.match(requete);
        const reseau = fetch(requete)
          .then((r) => {
            if (r.ok) cache.put(requete, r.clone());
            return r;
          })
          .catch(() => enCache);
        return enCache || reseau;
      }),
    );
    return;
  }

  if (requete.mode === "navigate") {
    e.respondWith(
      fetch(requete)
        .then((r) => {
          // Garde une copie des pages publiques consultées, pour les revoir sans réseau.
          if (r.ok && !url.pathname.startsWith("/admin") && !url.search.includes("suite=")) {
            const copie = r.clone();
            caches.open(PAGES).then((c) => c.put(requete, copie));
          }
          return r;
        })
        .catch(async () => (await caches.match(requete)) || (await caches.match(HORS_LIGNE))),
    );
  }
});
