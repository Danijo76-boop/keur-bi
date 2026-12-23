import "server-only";
import { randomBytes } from "crypto";
import sharp from "sharp";
import { db } from "./db";
import { verifierImage } from "./moderation-image";

/* ── Stockage des fichiers envoyés ──
   Pour l'instant dans la base. Le jour où les fichiers partent vers un stockage dédié
   (Supabase Storage, S3…), seules les deux fonctions ci-dessous changent. */

export const TAILLE_MAX_IMAGE = 5_000_000; // 5 Mo
const PREFIXE_URL = "/api/fichiers/";

// Seuls trois formats sont acceptés. Le type est reconnu d'après le contenu réel du fichier (son début et sa fin),
// jamais d'après le type annoncé par le navigateur ni le nom du fichier : un script ou un PDF renommé en .jpg est refusé.
const FORMATS: { type: string; extension: string; test: (o: Buffer) => boolean }[] = [
  {
    type: "image/jpeg",
    extension: "jpg",
    // Commence par FF D8 FF et se termine par le marqueur de fin d'image FF D9 (des octets de remplissage peuvent suivre).
    test: (o) => o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff && o.subarray(-64).includes(Buffer.from([0xff, 0xd9])),
  },
  {
    type: "image/png",
    extension: "png",
    // Signature PNG, premier bloc IHDR, et bloc de fin IEND.
    test: (o) =>
      o.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) &&
      o.subarray(12, 16).toString("ascii") === "IHDR" &&
      o.subarray(-12).includes(Buffer.from("IEND", "ascii")),
  },
  {
    type: "image/webp",
    extension: "webp",
    // En-tête RIFF…WEBP dont la taille annoncée correspond à la taille réelle du fichier.
    test: (o) =>
      o.subarray(0, 4).toString("ascii") === "RIFF" && o.subarray(8, 12).toString("ascii") === "WEBP" && Math.abs(o.readUInt32LE(4) + 8 - o.length) <= 1,
  },
];

export function formatReel(donnees: Buffer): { type: string; extension: string } | undefined {
  if (donnees.length < 16) return undefined;
  return FORMATS.find((f) => f.test(donnees));
}

/* ── Reconstruction de l'image ──
   Un fichier peut être à la fois une vraie image et une cachette : du code (« <script>… ») glissé dans un bloc
   de commentaire ou de métadonnées passe le contrôle du format. Chaque image est donc redessinée à partir de
   ses seuls pixels : tout le reste disparaît (code caché, commentaires, position GPS, modèle du téléphone…).
   Une image que la bibliothèque ne sait pas lire entièrement est refusée. */
const PIXELS_MAX = 40_000_000; // 40 millions de pixels : refuse les « bombes » d'image qui épuiseraient la mémoire
const COTE_MAX = 4000; // les photos plus grandes sont réduites : inutile de stocker davantage pour une annonce

export async function reconstruireImage(donnees: Buffer, type: string): Promise<Buffer | null> {
  try {
    const image = sharp(donnees, { failOn: "warning", limitInputPixels: PIXELS_MAX, animated: false })
      .rotate() // applique l'orientation du téléphone avant de jeter les métadonnées
      .resize({ width: COTE_MAX, height: COTE_MAX, fit: "inside", withoutEnlargement: true });
    // Sans withMetadata() ni withExif(), sharp n'écrit aucune métadonnée dans le nouveau fichier.
    if (type === "image/jpeg") return await image.jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    if (type === "image/png") return await image.png({ compressionLevel: 9 }).toBuffer();
    if (type === "image/webp") return await image.webp({ quality: 86 }).toBuffer();
    return null;
  } catch {
    return null;
  }
}

// Nom donné par le serveur : 32 caractères aléatoires et l'extension du format réel. Le nom d'origine n'est jamais gardé.
export const nomFichier = (extension: string) => `${randomBytes(16).toString("hex")}.${extension}`;

export type ResultatImage = { ok: true; url: string } | { ok: false; erreur: string; motifs?: string[] };

// Reçoit une image encodée (« data:image/jpeg;base64,… ») et renvoie l'adresse où elle sera servie.
// Option « prive » : pièce d'identité. Elle est reconstruite comme une photo, mais jamais servie publiquement, et
// la vérification automatique du contenu est sautée (elle refuse justement les documents qui montrent des données personnelles).
export async function enregistrerImage(dataUrl: string, auteurId: string, options: { prive?: boolean } = {}): Promise<ResultatImage> {
  // L'en-tête est lu à part : une expression régulière sur plusieurs millions de caractères fait tomber le serveur.
  const virgule = dataUrl.indexOf(",");
  const entete = /^data:(image\/[a-z]+);base64$/.exec(dataUrl.slice(0, Math.max(0, virgule)));
  if (virgule < 0 || !entete) return { ok: false, erreur: "Image illisible." };
  const base64 = dataUrl.slice(virgule + 1);
  // Taille vérifiée avant de décoder quoi que ce soit (4 caractères base64 = 3 octets).
  if (Math.floor((base64.length * 3) / 4) > TAILLE_MAX_IMAGE + 2) return { ok: false, erreur: "Image trop lourde (5 Mo au maximum)." };
  const donnees = Buffer.from(base64, "base64");
  // Base64 strict : un caractère étranger est ignoré par le décodeur, on le détecte en réencodant.
  if (donnees.toString("base64").replace(/=+$/, "") !== base64.replace(/=+$/, "")) return { ok: false, erreur: "Image illisible." };
  if (donnees.length === 0) return { ok: false, erreur: "Image vide." };
  if (donnees.length > TAILLE_MAX_IMAGE) return { ok: false, erreur: "Image trop lourde (5 Mo au maximum)." };
  const annonce = entete[1];
  const format = formatReel(donnees);
  if (!format) return { ok: false, erreur: "Format non accepté : JPG, PNG ou WebP uniquement." };
  // Le type annoncé doit correspondre au contenu réel (un PNG annoncé comme JPEG est suspect).
  if (annonce !== format.type && !(annonce === "image/jpg" && format.type === "image/jpeg"))
    return { ok: false, erreur: "Le contenu du fichier ne correspond pas à son format." };
  const type = format.type;
  const propre = await reconstruireImage(donnees, type);
  if (!propre || formatReel(propre)?.type !== type) return { ok: false, erreur: "Image abîmée ou illisible : essayez avec une autre photo." };
  // Contenu sexuel, violent, choquant ou données personnelles : refusé avant tout enregistrement.
  if (!options.prive) {
    const verdict = await verifierImage(propre, type);
    if (!verdict.ok) return { ok: false, erreur: verdict.erreur, motifs: verdict.motifs };
  }
  const fichier = await db.fichier.create({
    data: { id: nomFichier(format.extension), type, taille: propre.length, donnees: new Uint8Array(propre), auteurId, prive: options.prive === true },
    select: { id: true },
  });
  return { ok: true, url: PREFIXE_URL + fichier.id };
}

export async function lireFichier(id: string): Promise<{ type: string; donnees: Uint8Array; prive: boolean; auteurId: string | null } | null> {
  return db.fichier.findUnique({ where: { id }, select: { type: true, donnees: true, prive: true, auteurId: true } });
}

// Identifiant d'un fichier d'après son adresse (« /api/fichiers/<id> »), ou rien si l'adresse n'est pas des nôtres.
export function idFichier(url: unknown): string | undefined {
  return typeof url === "string" ? /^\/api\/fichiers\/([0-9a-f]{32}\.(?:jpg|png|webp))$/.exec(url)?.[1] : undefined;
}

// Un dossier d'identité ne peut citer que des pièces privées envoyées par la personne elle-même :
// ni la photo d'une annonce, ni la pièce de quelqu'un d'autre.
export async function piecesValides(urls: string[], auteurId: string): Promise<boolean> {
  const ids = urls.map(idFichier);
  if (ids.some((id) => !id)) return false;
  const uniques = [...new Set(ids as string[])];
  const trouves = await db.fichier.count({ where: { id: { in: uniques }, auteurId, prive: true } });
  return trouves === uniques.length;
}

// Supprime les pièces privées d'une personne qui ne servent plus à aucun dossier (anciens essais, dossier remplacé).
export async function oublierPieces(auteurId: string, garder: string[]) {
  const ids = garder.map(idFichier).filter((x): x is string => !!x);
  await db.fichier.deleteMany({ where: { auteurId, prive: true, id: { notIn: ids } } });
}

// Une photo d'annonce doit venir de notre stockage ou de la banque d'images d'exemple, jamais d'une adresse quelconque.
export function photoAcceptee(url: unknown): url is string {
  return (
    typeof url === "string" &&
    url.length < 300 &&
    (/^\/api\/fichiers\/[a-z0-9]+(\.(jpg|png|webp))?$/.test(url) || url.startsWith("https://images.unsplash.com/"))
  );
}
