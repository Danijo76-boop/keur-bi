/* ── Paramètres de la plateforme : types, valeurs par défaut et contrôle ──
   Partagé par le navigateur et le serveur. Les valeurs en vigueur sont enregistrées sur le serveur (table Reglage)
   et s'appliquent à tous les visiteurs ; seul un administrateur peut les modifier (/api/parametres). */

export type Flags = {
  comparateur: boolean;
  carte: boolean;
  boost: boolean;
  tfPrioritaire: boolean;
  signature: boolean;
  maintenance: boolean;
  // Vérification des Titres Fonciers auprès du cadastre et de la DGID.
  cadastre: boolean;
  // Encarts sponsorisés de partenaires sur les pages publiques.
  publicite: boolean;
  // Suspendus tant qu'un notaire ou un juriste ne les a pas validés au regard de la réglementation sénégalaise :
  simulateursCredit: boolean; // simulation de crédit, comparateur des banques, calcul du budget (pas encore de TEG ni de taux d'usure)
  fraisAchat: boolean; // calcul des frais de notaire et des droits (barème à faire valider)
  badgeTF: boolean; // badge « TF vérifié » (pas de liaison avec la DGID)
  commission: boolean; // commission KEUR GUI sur les ventes (statut d'intermédiaire à vérifier)
  servicesCarte: boolean; // page « Services à la carte » et boutons « Commander » (chaque service s'active à part)
  publicationPayante: boolean; // au-delà des annonces gratuites, publier une annonce se paie par Wave
  abonnementsPayants: boolean; // les abonnements agence et notaire se paient par Wave
};

// Services à la carte, activables un par un (Administration → Paramètres → Fonctionnalités).
export const SERVICES_IDS = ["rapport_tf", "visite_accompagnee", "bornage", "photos_pro", "estimation_certifiee", "pack_diaspora"] as const;
export type IdService = (typeof SERVICES_IDS)[number];

export type Parametres = {
  tauxCommission: number;
  prixBoost: number; // 30 jours
  prixBoost7: number;
  prixBoost15: number;
  prixPublication: number; // par annonce au-delà des annonces gratuites
  prixTFPrioritaire: number;
  tvaHonoraires: number;
  droitsEnregistrement: number;
  publiciteFonciere: number;
  fraisMutationTF: number;
  moisEnregistrement: number;
  penaliteRetard: number;
  alerteDGID1: number;
  alerteDGID2: number;
  delaiDGID: number;
  delaiKYC: number;
  scoreMin: number;
  docsAcheteur: string;
  docsVendeur: string;
  validiteOffre: number;
  acompteMin: number;
  maxContreOffres: number;
  decoteMax: number;
  delaiInactivite: number; // minutes sans activité avant la déconnexion automatique ; 0 = jamais
  flags: Flags;
  services: Record<IdService, boolean>;
};

export const PARAMETRES_DEFAUT: Parametres = {
  tauxCommission: 2,
  prixBoost: 15000,
  prixBoost7: 5000,
  prixBoost15: 9000,
  prixPublication: 5000,
  prixTFPrioritaire: 25000,
  tvaHonoraires: 18,
  droitsEnregistrement: 7,
  publiciteFonciere: 1,
  fraisMutationTF: 120000,
  moisEnregistrement: 3,
  penaliteRetard: 25,
  alerteDGID1: 30,
  alerteDGID2: 7,
  delaiDGID: 7,
  delaiKYC: 48,
  scoreMin: 40,
  docsAcheteur: "CNI, Justificatif domicile",
  docsVendeur: "CNI, TF original",
  validiteOffre: 7,
  acompteMin: 10,
  maxContreOffres: 3,
  decoteMax: 20,
  delaiInactivite: 30,
  flags: {
    comparateur: true,
    carte: true,
    boost: true,
    tfPrioritaire: false,
    signature: true,
    maintenance: false,
    cadastre: false,
    publicite: true,
    simulateursCredit: false,
    fraisAchat: false,
    badgeTF: false,
    commission: false,
    servicesCarte: false,
    publicationPayante: false,
    abonnementsPayants: false,
  },
  services: { rapport_tf: true, visite_accompagnee: true, bornage: true, photos_pro: true, estimation_certifiee: true, pack_diaspora: true },
};

// Ne garde que les champs connus, du bon type ; le reste reprend la valeur par défaut.
export function fusionnerParametres(brut: unknown): Parametres {
  const source = brut && typeof brut === "object" ? (brut as Record<string, unknown>) : {};
  const sortie: Record<string, unknown> = { ...PARAMETRES_DEFAUT };
  for (const [cle, defaut] of Object.entries(PARAMETRES_DEFAUT)) {
    if (cle === "flags" || cle === "services") continue;
    const v = source[cle];
    if (typeof defaut === "number" && typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e12) sortie[cle] = v;
    if (typeof defaut === "string" && typeof v === "string") sortie[cle] = v.slice(0, 500);
  }
  const flagsSource = source.flags && typeof source.flags === "object" ? (source.flags as Record<string, unknown>) : {};
  const flags = { ...PARAMETRES_DEFAUT.flags };
  for (const cle of Object.keys(flags) as (keyof Flags)[]) if (typeof flagsSource[cle] === "boolean") flags[cle] = flagsSource[cle] as boolean;
  const servicesSource = source.services && typeof source.services === "object" ? (source.services as Record<string, unknown>) : {};
  const services = { ...PARAMETRES_DEFAUT.services };
  for (const id of SERVICES_IDS) if (typeof servicesSource[id] === "boolean") services[id] = servicesSource[id] as boolean;
  return { ...(sortie as Parametres), flags, services };
}
