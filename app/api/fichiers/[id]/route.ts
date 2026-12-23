import { compteCourant } from "@/lib/serveur/auth";
import { lireFichier } from "@/lib/serveur/fichiers";
import { avecJournal, log } from "@/lib/serveur/journal";

// GET /api/fichiers/<id> : sert une photo d'annonce, publique comme les annonces elles-mêmes.
// Une pièce d'identité (fichier privé) n'est servie qu'à son auteur et à l'équipe de vérification ; pour tous les autres,
// elle « n'existe pas » (404), sans dire si l'adresse est bonne.
async function get(_requete: Request, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  try {
    const fichier = /^[a-z0-9]+(\.(jpg|png|webp))?$/.test(params.id) ? await lireFichier(params.id) : null;
    if (!fichier) return new Response("Fichier introuvable.", { status: 404 });
    if (fichier.prive) {
      const moi = await compteCourant();
      const autorise = !!moi && (moi.id === fichier.auteurId || moi.role === "admin" || moi.role === "moderateur");
      if (!autorise) return new Response("Fichier introuvable.", { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    return new Response(Buffer.from(fichier.donnees), {
      headers: {
        "Content-Type": fichier.type,
        // Un fichier ne change jamais une fois enregistré : le navigateur peut le garder indéfiniment.
        // Une pièce d'identité n'est jamais gardée en cache, ni par le navigateur ni par un serveur intermédiaire.
        "Cache-Control": fichier.prive ? "private, no-store" : "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        // Une image ne doit jamais pouvoir exécuter quoi que ce soit, même ouverte seule dans un onglet.
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (e) {
    log.erreur("GET /api/fichiers/[id]", e);
    return new Response("Service indisponible.", { status: 503 });
  }
}

export const GET = avecJournal("GET /api/fichiers/[id]", get);
