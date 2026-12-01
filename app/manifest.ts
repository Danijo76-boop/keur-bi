import type { MetadataRoute } from "next";

// Manifeste de l'application installable (PWA) : nom, icônes, couleurs et ouverture plein écran sur téléphone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "KEUR GUI — Immobilier au Sénégal",
    short_name: "KEUR GUI",
    description: "Achetez, vendez et louez des biens immobiliers au Sénégal : terrains, villas, appartements.",
    lang: "fr",
    start_url: "/?source=application",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1B2A4A",
    theme_color: "#1B2A4A",
    categories: ["business", "lifestyle"],
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Annonces", url: "/annonces", icons: [{ src: "/icones/icone-192.png", sizes: "192x192" }] },
      { name: "Publier une annonce", url: "/publier", icons: [{ src: "/icones/icone-192.png", sizes: "192x192" }] },
      { name: "Mon espace", url: "/tableau-de-bord", icons: [{ src: "/icones/icone-192.png", sizes: "192x192" }] },
    ],
  };
}
