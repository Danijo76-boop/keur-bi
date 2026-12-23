import { dirname } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Numéro de version (package.json) et commit déployé, affichés en bas de chaque page.
const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const commit = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "").slice(0, 7);

/** @type {import('next').NextConfig} */

const developpement = process.env.NODE_ENV !== "production";

// Politique de sécurité du contenu : le navigateur ne charge que ce que le site utilise réellement.
// Les scripts en ligne restent permis car Next.js et le script de thème en ont besoin ; en développement,
// le rechargement à chaud demande en plus « unsafe-eval » et les WebSockets.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${developpement ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.unsplash.com https://picsum.photos https://tile.openstreetmap.org",
  "font-src 'self' data:",
  `connect-src 'self'${developpement ? " ws: wss:" : ""}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(developpement ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// Fichiers envoyés (photos) : aucune ressource, aucun script, et page isolée.
const CSP_FICHIERS = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";

const enTetesSecurite = [
  { key: "Content-Security-Policy", value: csp },
  // Interdit d'afficher le site dans un cadre d'un autre site (protection contre le « clickjacking »).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Géolocalisation, caméra et micro ne sont pas utilisés : on les ferme.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // HTTPS obligatoire pendant deux ans (uniquement en ligne : en local le site tourne en HTTP).
  ...(developpement ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

const nextConfig = {
  env: { NEXT_PUBLIC_VERSION: version, NEXT_PUBLIC_COMMIT: commit },
  // Dossier de compilation : modifiable pour compiler une version de production sans gêner le serveur de développement.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Racine du projet : évite que Next.js confonde ce dossier avec un projet parent.
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url)),
  // N'annonce pas la technologie utilisée.
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "picsum.photos" },
    ],
  },
  async headers() {
    // Les fichiers envoyés par les utilisateurs reçoivent une politique bien plus stricte que les pages :
    // rien ne peut s'y exécuter, même ouverts seuls dans un onglet (« sandbox »). La règle générale ne doit pas
    // l'écraser : elle s'applique donc à tout sauf à /api/fichiers/.
    const sansCSP = enTetesSecurite.filter((e) => e.key !== "Content-Security-Policy");
    return [
      { source: "/((?!api/fichiers/).*)", headers: enTetesSecurite },
      { source: "/api/fichiers/:id*", headers: [...sansCSP, { key: "Content-Security-Policy", value: CSP_FICHIERS }] },
    ];
  },
};

export default nextConfig;
