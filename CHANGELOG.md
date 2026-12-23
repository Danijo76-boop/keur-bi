# Historique des versions

Chaque version mise en ligne porte une étiquette Git (`v1.14.0`…) et son numéro est affiché en bas de chaque page du site.

Pour une nouvelle version : augmenter `version` dans `package.json` et ajouter sa section en haut de ce fichier, dans la même pull request.
L'étiquette et la « release » GitHub sont créées automatiquement à la fusion dans `main`.

- Nouvelle fonctionnalité : 1.38.0 → **1.39.0**
- Simple correctif : 1.38.0 → **1.38.1**

## [1.38.0] — 2026-12-23

Le bonhomme de la connexion a des bras, des jambes et des pieds, et gesticule :
- Au repos, ses bras bougent un peu, chacun à son rythme ; un pied tape la mesure, l'autre se balance.
- Échec : bras tombants qui s'agitent, il trépigne. Réussite : bras levés qui s'agitent et jambes qui s'écartent pendant le saut.
- Les bras partent des épaules et suivent les mains (yeux cachés, regard entre les doigts).
- Mouvements coupés pour les personnes qui ont demandé à les limiter.

## [1.37.0] — 2026-12-23

Le bonhomme de la connexion suit le curseur du regard : ses yeux se tournent vers la souris (ou le doigt sur téléphone) où qu'elle soit dans la page. Pendant la saisie de l'email il continue de lire le texte ; pendant le mot de passe il garde les yeux cachés. Suivi coupé pour les personnes qui ont demandé à limiter les mouvements (le regard se déplace sans glisser).

## [1.36.0] — 2026-12-23

Bonhomme animé sur la page de connexion : une petite maison aux couleurs de KEUR GUI (`components/BonhommeConnexion.tsx`, dessin SVG et animations CSS).
- Il suit des yeux l'adresse email pendant la saisie, se cache les yeux pendant la saisie du mot de passe, et regarde entre ses doigts quand le mot de passe est affiché (œil).
- Échec : il secoue la tête, l'air triste, avec une larme et « Oups ! ». Réussite : il saute de joie avec des confettis et « Bienvenue ! », puis l'espace s'ouvre (1,1 seconde plus tard).
- Aussi sur l'étape du code reçu par WhatsApp, SMS ou email (code faux, code juste).
- Animations coupées pour les personnes qui ont demandé à limiter les mouvements ; purement décoratif (les messages d'erreur restent écrits). Bulles traduites dans les 5 langues.

## [1.35.1] — 2026-12-23

Logo aux couleurs du site : même dessin, fond bleu nuit, maison et clé corail, poignée de main corail clair et blanche. Appliqué au logo du site, à l'icône de l'onglet, à l'icône iPhone et aux icônes de l'application installée.

## [1.35.0] — 2026-12-23

Nouveau design « clair & corail », inspiré d'un modèle de site immobilier.
- Site clair par défaut (fond blanc, bandeaux gris-bleu très doux), couleur d'accent corail, titres et bandeaux bleu nuit. Le mode nuit reste disponible (bouton lune), aux mêmes couleurs.
- Titres en Poppins (incluse dans le projet, licence OFL), à la place de Syne.
- Menu : barre blanche, texte bleu nuit, rubrique active en corail.
- Accueil en deux colonnes : texte et recherche à gauche (carte blanche aux angles nets), grande photo d'annonce à droite avec vignettes des autres annonces et étiquettes blanches ; trame de points corail.
- Boutons aux angles plus nets ; bouton secondaire blanc bordé. Bandeaux (diaspora, guides, bienvenue) bleu nuit avec halo corail.

## [1.34.0] — 2026-12-23

Nouveau design « nuit & orange » sur tout le site.
- Site sombre par défaut (noir profond), couleur d'accent orange pour les boutons, les liens et les repères ; le mode jour reste disponible (bouton soleil/lune).
- Titres en Syne (police large et géométrique, incluse dans le projet, licence OFL), à la place de Plus Jakarta Sans.
- Accueil : fond noir à faisceaux de lumière orange, vitrine en portrait, étiquettes en verre dépoli, boutons « Voir les annonces » et « Parler à un conseiller » ; bandeau « agence ou vendeur » orange.
- Menu : rubriques en pastilles, rubrique active encadrée. Icônes, carte, bannières (diaspora, guides, bienvenue, tarifs, agences) aux nouvelles couleurs. Nouveau bouton secondaire `btn-sombre` et effet `verre`.

Envoi des pièces d'identité (vérification KYC).
- Recto, verso, selfie et justificatif de domicile sont maintenant réellement envoyés (avant : seul le nom du fichier était noté). Photo prise ou choisie, réduite dans le navigateur, puis reconstruite par le serveur : code caché, position GPS et appareil supprimés. Aperçu de chaque pièce ; une pièce peut être remplacée.
- Les pièces sont **privées** : servies seulement à leur titulaire et à l'équipe (administrateurs, modérateurs) ; pour tous les autres, elles « n'existent pas » (404). Jamais gardées en cache.
- Le serveur vérifie le dossier : 4 pièces obligatoires, chacune doit être une pièce privée envoyée par la personne elle-même (ni la pièce d'un autre, ni une adresse extérieure). Les pièces d'essai inutilisées sont supprimées à l'envoi du dossier. Pas de nouvel envoi pendant la revue. Limite : 20 pièces par heure.
- Équipe : la file KYC affiche les vignettes des pièces, à ouvrir en grand dans un nouvel onglet. Profil : « Envoyée (privée) » au lieu d'un nom de fichier.
- Nouvelle colonne `Fichier.prive` (migration `20261223120000_pieces_identite`).
- Tests : 18 nouvelles attaques sur les pièces d'identité (92 vérifications au total).

## [1.33.2] — 2026-12-23

Photos envoyées : sécurité renforcée.
- Chaque photo est redessinée à partir de ses seuls pixels (bibliothèque sharp) : un code caché dans l'image (« <script>… » dans un commentaire ou des métadonnées) est supprimé, ainsi que la position GPS, le modèle du téléphone et les autres métadonnées. Une image illisible ou une « bombe » d'image (dimensions gigantesques) est refusée ; les photos de plus de 4000 pixels de côté sont réduites.
- Les photos sont de nouveau servies en mode verrouillé (« sandbox ») : la règle de sécurité générale des pages écrasait la règle stricte des fichiers.
- Une grande photo (vers 4-5 Mo) faisait tomber l'envoi (erreur 503) : l'en-tête est maintenant lu à part et la taille vérifiée avant le décodage.
- Tests : 7 nouveaux tests de reconstruction et 6 nouvelles attaques dans `npm run test:securite` (74 vérifications).

## [1.33.1] — 2026-12-21

Audit de sécurité complet :
- Signalement d'incident : un lien vers un autre site (« //pirate.example ») n'est plus accepté comme page du site.
- Paquets : 2 failles corrigées dans les outils de développement (cross-spawn, minimatch) ; correctifs appliqués à Next.js 15.5.31, React 19.3.1 et au SDK Anthropic. `npm audit` : 0 faille. Aucun paquet inutile.
- Historique Git : 108 commits analysés avec gitleaks et une recherche des clés Resend, Anthropic, Wave, GitHub, AWS et Neon : aucune clé n'a fuité.
- Tests de sécurité : 68 vérifications (11 nouvelles) : inscription (rôle imposé ignoré, mot de passe chiffré bcrypt coût 12, mot de passe faible refusé), code caché dans un titre (XSS), injections SQL dans la recherche, lien extérieur dans un signalement.

## [1.33.0] — 2026-12-18

Mot de passe : un œil au bout du champ affiche ou masque ce qui a été tapé (connexion, inscription, mot de passe oublié). Le mot de passe affiché n'est ni corrigé ni mis en majuscule par le téléphone.

Tests de sécurité automatiques (`npm run test:securite`), lancés à chaque pull request :
- 57 vérifications où un « pirate » essaie de tricher : montant modifié, durée inventée, paiement d'un autre, fausse notification Wave, paiement rejoué, abonnement ou mise en avant sans payer.
- Données personnelles : comptes des autres, rôle administrateur, identité validée soi-même, pages d'administration, requêtes venant d'un autre site.
- Fichiers piégés, cookie de session protégé, en-têtes de sécurité.
- Le script crée ses propres comptes de test puis les supprime ; il refuse de viser autre chose qu'un serveur local.

## [1.32.1] — 2026-12-17

Renforcements de sécurité (revue de code) :
- Signalement d'incident : l'accusé de réception envoyé à un visiteur non connecté ne recopie plus son nom ni son message. Le formulaire ne peut plus servir à envoyer un texte trompeur à n'importe quelle adresse au nom de KEUR GUI.
- Connexion : les mots de passe erronés sont comptés par compte et par adresse IP. Un inconnu qui tape votre email ne bloque plus que sa propre adresse. Un plafond global (60 essais par heure et par compte) arrête les attaques réparties ; « Mot de passe oublié » le débloque.
- Assistant : plafond de 500 questions par jour pour tout le site (réglable avec `ASSISTANT_MAX_PAR_JOUR`), en plus des 40 par heure et par adresse, pour maîtriser la facture.

## [1.32.0] — 2026-12-15

Nouvelle barre de recherche de l'accueil, en segments :
- Une seule pilule avec trois parties : « Où ? », « Type de bien » et « Budget », puis le bouton Rechercher.
- La partie ouverte ressort en blanc sur la barre grisée ; le fond blanc glisse d'une partie à l'autre.
- « Où ? » propose des lieux populaires, puis les suggestions habituelles dès deux lettres.
- « Type de bien » : bascule Acheter / Louer et choix du type ; « Budget » : fourchettes de prix (achat) ou de loyer mensuel (location), envoyées en `prixMin` / `prixMax`.
- Clic à l'extérieur ou Échap pour refermer ; sur téléphone, les parties s'empilent dans une carte.
- Les panneaux passent désormais par-dessus la suite de la page (le bandeau d'accueil ne les coupe plus).
- Textes traduits dans les cinq langues.

## [1.31.0] — 2026-12-15

Déclaration d'incident par les clients, envoyée par email à l'équipe :
- Lien « Signaler un problème » dans le pied de page, le menu du compte et le menu mobile, sur toutes les pages.
- Le client choisit le type de problème (technique, connexion, paiement, annonce suspecte, comportement d'un utilisateur, dossier, autre) et décrit ce qui s'est passé. La page où il se trouvait et son appareil sont joints automatiquement.
- Un client connecté est reconnu ; un visiteur indique son nom et son email.
- L'équipe reçoit un email avec tous les détails (« Répondre » écrit directement au client) ; le client reçoit un accusé de réception avec une référence (ex. INC-7K2Q9F).
- Destinataires : la variable EMAIL_INCIDENTS (adresses séparées par des virgules), sinon les comptes administrateurs. L'envoi passe par Resend (RESEND_API_KEY).
- Chaque incident est aussi gardé dans Administration → Incidents (nouveau, en cours, résolu) : rien n'est perdu si l'email ne part pas.
- 5 signalements par heure au maximum par compte ou par adresse, contre les abus. Formulaire traduit dans les 5 langues.

## [1.30.0] — 2026-12-15

Photo de profil et nouvel en-tête « À propos de moi » sur la page Mon profil :
- Une carte avec la photo de la personne (ou son initiale dans un rond de couleur), son nom et son profil (Acheteur, Agence…).
- Bouton « Ajouter » (appareil photo) sous la photo, « Modifier » une fois la photo en place, et « Retirer la photo ».
- La photo est recadrée en carré et réduite dans le navigateur avant l'envoi (rapide même sur un réseau faible), puis contrôlée comme les photos d'annonces (format réel, taille, contenu inapproprié). L'ancienne photo est supprimée quand on la remplace.
- Le bouton « Modifier » en haut amène au formulaire des informations personnelles.
- La photo apparaît aussi dans le menu du compte, sur ordinateur et sur mobile.

## [1.29.0] — 2026-12-14

Le site parle cinq langues : français, anglais, wolof, arabe et espagnol.
- Un sélecteur de langue (globe) dans le menu, et dans le menu mobile. Le choix est gardé d'une visite à l'autre ; sans choix, la langue du navigateur est utilisée.
- Traduits dans cette version : menu, barre mobile, pied de page, accueil, liste des annonces et filtres, fiche d'un bien (caractéristiques, simulateurs, historique, Titre Foncier), connexion et inscription, fenêtre d'inactivité.
- L'arabe s'affiche de droite à gauche ; les prix restent lisibles (« 300 000 FCFA » ne s'inverse pas).
- Le wolof est une première version, à faire relire par un locuteur natif.
- Espaces membres et administration : restent en français pour l'instant (prochaines versions).
- Un test vérifie que chaque texte traduisible a sa traduction dans les quatre langues.

## [1.28.0] — 2026-12-14

Déconnexion automatique après une période sans activité, pour protéger les comptes (ordinateur partagé, téléphone oublié) :
- Après 30 minutes sans activité (souris, clavier, toucher, défilement), la session se ferme. Une minute avant, une fenêtre « Toujours là ? » propose de rester connecté, avec le compte à rebours.
- Plusieurs onglets ouverts : l'activité dans l'un garde la session ouverte dans tous.
- Après la déconnexion, la page de connexion l'explique et ramène à la page où l'on était.
- Le serveur ferme aussi lui-même toute session restée inactive, même navigateur fermé : une session abandonnée ne peut plus être réutilisée.
- Délai réglable dans Administration → Paramètres → Sécurité des connexions (5 minutes à 24 heures, 0 = jamais).

## [1.27.0] — 2026-12-01

Barre de navigation en bas de l'écran sur téléphone et tablette, comme dans les applications mobiles :
- Accueil, Annonces, un gros bouton « + » au centre pour publier, Messages (avec le nombre de messages non lus) et Mon espace (ou Connexion pour un visiteur).
- L'onglet de la page en cours est mis en évidence. Le menu ☰ en haut garde toutes les autres rubriques.
- L'assistant et le bandeau « Installer l'application » se placent au-dessus de la barre. Rien ne change sur ordinateur ni dans l'administration.

## [1.26.1] — 2026-12-01

Correctifs de l'application installée sur iPhone :
- Plus de zoom automatique bloqué après avoir touché un champ (page agrandie et coupée à droite) : champs en 16 px sur téléphone.
- L'en-tête ne passe plus sous la barre d'état (heure, batterie) ; bandeaux du bas au-dessus de la barre d'accueil.
- Administration → Paramètres : les onglets passent à la ligne sur téléphone au lieu de sortir de l'écran.
- Formulaire d'inscription : textes d'aide raccourcis pour ne plus être coupés.

## [1.26.0] — 2026-12-01

Application installable sur téléphone (PWA) :
- Icône KEUR GUI sur l'écran d'accueil, ouverture en plein écran sans barre du navigateur, couleurs du site.
- Android : bandeau « Installer l'application ». iPhone : explication en deux gestes (Partager → Sur l'écran d'accueil). Le bandeau se fait oublier 30 jours si on le ferme.
- Réseau faible ou coupé : les pages déjà consultées restent disponibles, sinon une page « Pas de connexion ». Les données, la connexion et les paiements ne sont jamais servis depuis le cache.
- Raccourcis depuis l'icône (appui long sur Android) : Annonces, Publier, Mon espace.

## [1.25.0] — 2026-11-30

Paiement par Wave, comme la publicité sur Facebook :
- Booster une annonce 7, 15 ou 30 jours (prix réglables) : badge « En vedette » et place en tête des résultats, accordés dès le paiement confirmé.
- Publication payante : au-delà des annonces gratuites, l'annonce est enregistrée puis mise en ligne après paiement.
- Abonnements agence et notaire payés au mois ou à l'année (−20 %), avec date de fin ; à l'échéance, le compte revient au plan gratuit.
- Chaque option s'active dans Administration → Paramètres. Les paiements reçus s'affichent dans Administration → Revenus.
- Sécurité : montant toujours calculé par le serveur ; un paiement n'est appliqué qu'après relecture de son état chez Wave, une seule fois.
- Sans clé Wave (WAVE_API_KEY) : paiement simulé en local pour les tests, paiement indisponible sur le site en ligne.

## [1.24.0] — 2026-11-30

- Services à la carte (rapport TF, visite accompagnée, bornage, photos, estimation, pack diaspora) : un interrupteur pour la rubrique et un par service dans Administration → Paramètres → Fonctionnalités. Rubrique inactive par défaut. Les boutons « Commander », la page Services et ses liens suivent ces réglages.

## [1.23.0] — 2026-11-30

- Les paramètres de la plateforme (fonctions actives, tarifs, frais, mode maintenance…) sont enregistrés sur le serveur : un changement fait par l'administrateur dans Administration → Paramètres s'applique aussitôt à tous les visiteurs. Avant, il ne valait que dans le navigateur de l'administrateur.
- Historique des modifications gardé en base (qui, quand, quels champs) ; seuls les administrateurs peuvent modifier.

## [1.22.0] — 2026-11-30

En attendant leur validation au regard de la réglementation sénégalaise (notaire, juriste), quatre fonctions sont suspendues. Elles se réactivent dans Administration → Paramètres → Fonctionnalités :
- Simulateurs de crédit (simulation sur les annonces, /financement, /budget) : pas encore de TEG ni de contrôle du taux d'usure.
- Calcul des frais d'achat (/frais, frais sur les annonces) : barème à faire valider par un notaire.
- Badge « TF Vérifié DGID » et filtre par statut de TF : le site n'est pas relié à la DGID. Le TF s'affiche comme « déclaré par le vendeur, à vérifier avec votre notaire ».
- Commission KEUR GUI sur les ventes (Tarifs, FAQ) : statut d'intermédiaire à vérifier.

Les textes de l'accueil et du pied de page ne promettent plus de « Titres Fonciers vérifiés ».

## [1.21.0] — 2026-11-26

- La carte des annonces se consulte sans compte, comme les annonces.
- Accueil : les boutons « Zones » deviennent une liste déroulante « Région » dans le formulaire de recherche.
- Les 14 régions du Sénégal sont proposées partout (recherche, filtres, publication, alertes), au lieu de 5.
- Champ de recherche des annonces : texte d'aide raccourci pour ne plus être coupé.

## [1.20.0] — 2026-11-26

- Inscription : choix du profil (acheteur, vendeur particulier, agence, agent, notaire, clerc) avec ses champs obligatoires — par exemple NINEA, RCCM et adresse pour une agence, n° d'inscription à la Chambre des notaires pour un notaire. Vérifiés dans le navigateur et sur le serveur.
- Le compte démarre en acheteur ; l'administrateur accepte ou refuse la demande (avec motif) dans Utilisateurs & KYC. La personne voit où en est sa demande sur son tableau de bord.

## [1.19.0] — 2026-11-26

Sécurité :
- Sécurité par ligne (Row Level Security) activée sur les 38 tables : sans identité d'utilisateur, un accès direct à la base ne voit rien ; chaque utilisateur ne voit que ses propres données.
- Pages d'administration contrôlées sur le serveur : réservées à l'équipe, et certaines sections aux seuls administrateurs.
- Connexion : 5 essais par minute et par adresse IP, puis blocage de 15 minutes.
- Photos : JPG, PNG ou WebP uniquement, 5 Mo au maximum, format vérifié sur le contenu réel du fichier, nom aléatoire donné par le serveur.

## [1.18.1] — 2026-11-25

- L'assistant est masqué tant que la clé `ANTHROPIC_API_KEY` n'est pas configurée ; il réapparaît de lui-même une fois la clé ajoutée et le site remis en ligne.

## [1.18.0] — 2026-11-25

- Assistant KEUR GUI : bulle de discussion en bas à droite de chaque page (sauf l'administration). Il conseille des annonces du catalogue avec un lien vers leur fiche, explique les étapes d'un achat et l'usage du site. Réponses au fil de l'eau, limite de 40 questions par heure et par adresse.

## [1.17.0] — 2026-11-25

- Nouveau logo : en-tête, pied de page, page Bienvenue, icône de l'onglet et de l'écran d'accueil du téléphone, en-tête des PDF.

## [1.16.0] — 2026-11-25

- Rôles & habilitations : un accordéon par profil (nombre d'habilitations, mention « Modifié »), au lieu d'un grand tableau à faire défiler.

## [1.15.1] — 2026-11-25

- Correctif : la liste de suggestions de l'accueil ne passe plus sous les boutons « Zones ».

## [1.15.0] — 2026-11-25

- Suggestions pendant la recherche (accueil et page des annonces) : quartiers, villes et régions avec le nombre d'annonces, puis les annonces correspondantes.
- La recherche ignore les accents et l'ordre des mots (« sacre coeur » trouve « Sacré-Cœur »).

## [1.14.0] — 2026-11-25

- Numéro de version et mention « Développé par Danytech » en bas de chaque page.
- Étiquette Git et release GitHub créées automatiquement à chaque mise en ligne.

## [1.13.0] — 2026-11-25

- La grande image de l'accueil fait défiler les annonces en vedette (jusqu'à cinq), au lieu d'une seule annonce fixe.

## [1.12.0] — 2026-11-25

- Les annonces se consultent sans compte ; contacter, demander une visite, faire une offre, appeler ou ajouter aux favoris demande d'être connecté.

## [1.11.0] — 2026-11-25

- Nouveau nom : KEUR GUI.
- Inscription simple : les profils professionnels sont attribués par l'administrateur.
- Polices intégrées au site.

## [1.10.0] — 2026-11-24

- Icônes pleines et pastilles de couleur dans la navigation.

## [1.9.0] — 2026-11-24

- Charte graphique révisée (couleurs, contrastes, titres).

## [1.8.0] — 2026-11-24

- Qualité du code : ESLint, Prettier, tests automatiques et vérification GitHub.

## [1.7.0] — 2026-11-24

- Tous les rapports et fichiers téléchargeables en PDF et Excel.

## [1.6.0] — 2026-11-24

- Accueil plus vivant (animations).

## [1.5.0] — 2026-11-24

- Retrait des avis et témoignages fictifs.

## [1.4.0] — 2026-11-24

- Sécurité de la connexion renforcée : mot de passe oublié, mots de passe plus solides, alerte de connexion.

## [1.3.0] — 2026-11-24

- Code de connexion par SMS quand WhatsApp n'aboutit pas.

## [1.2.0] — 2026-11-24

- Connexion en deux temps avec un code envoyé par WhatsApp.

## [1.1.0] — 2026-11-24

- Vérification automatique du contenu des photos avant publication.

## [1.0.0] — 2026-11-22

- Version de départ de la plateforme.
