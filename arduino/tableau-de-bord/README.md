# Tableau de bord des parcelles

Serveur et site web qui reçoivent les mesures des [boîtiers connectés](../esp32-connecte/README.md), les affichent (courbes sur 24 h, 48 h ou 7 jours), donnent des conseils (arrosage, qualité de l'eau, salinité et pH du sol, engrais) et permettent d'arroser ou d'arrêter à distance.

Prototype sans aucune dépendance : il suffit de Node.js 20 ou plus.

```
Boîtier ESP32 ──POST /api/mesures (toutes les 2 min)──► serveur ──► fichiers donnees/
      ▲                                                    │
      └──────── réponse : réglages + ordres en attente ◄───┘
                                                           │
Navigateur ◄── tableau de bord (public/) ◄─ GET /api/... ──┘
```

C'est toujours le boîtier qui appelle le serveur : rien à ouvrir sur le réseau du champ. Un ordre donné sur le site part avec la réponse au prochain envoi du boîtier (sous 2 minutes).

## Lancer

```bash
cd arduino/tableau-de-bord
node serveur.mjs
```

Ouvrir http://localhost:3000. Au premier lancement, le serveur affiche deux clés, **à noter** (elles ne sont plus affichées ensuite) :

- la **clé d'administration**, demandée par le site pour arroser, arrêter ou changer les réglages ;
- la **clé du boîtier** « parcelle-1 », à copier dans le `config.h` de l'ESP32.

Ajouter une parcelle : `node serveur.mjs ajouter parcelle-2 "Parcelle du bas"` (affiche sa clé).

## Essayer sans matériel

Dans un second terminal, un faux boîtier envoie 48 h d'historique puis des mesures en direct :

```bash
node simulateur.mjs --cle <clé du boîtier> --vitesse 5
```

Ouvert sans serveur (en fichier statique), le site passe en **mode démonstration** : une parcelle simulée tourne directement dans le navigateur.

## Ce que fait le site

- **Verdict** en tête de page : faut-il arroser ?
- **Réserve en eau du sol** : courbe avec la zone sèche, les seuils et les moments où la vanne était ouverte.
- **Arrosage** : état de la vanne, boutons « Arroser maintenant » et « Arrêter 1 h ».
- **Conseils**, du plus urgent au moins urgent :
  - arrosage (réserve sous le seuil, stress hydrique, sol saturé) ;
  - eau du réservoir (classe FAO, rendement attendu pour la culture, pH) ;
  - sol (salinité, acidité, alcalinité) ;
  - engrais : quand **ne pas** en mettre (sol salé, pH à corriger, sol sec). Les doses demandent une analyse de sol en laboratoire.
- **Dernières mesures** et petites courbes : salinité de l'eau et du sol, pH.
- **N, P, K** de la sonde de sol, présentés comme indicatifs.
- **Réglages** de chaque parcelle : type de sol (dior, deck-dior, deck), culture, seuils, durées d'impulsion et de pause.

Les règles agronomiques sont dans `public/conseils.js`, partagé par le serveur et le site.

## API

| Requête | Qui | Rôle |
|---|---|---|
| `POST /api/mesures` | boîtier, en-tête `Authorization: Bearer <clé du boîtier>` | envoie une mesure ; la réponse contient `reglages` et `ordres` |
| `GET /api/boitiers` | site | liste des parcelles avec leur dernière mesure |
| `GET /api/boitiers/<id>/mesures?heures=48` | site | historique |
| `POST /api/boitiers/<id>/ordres` `{"action":"arroser"}` ou `"stop"` | site, en-tête `X-Cle-Admin` | ordre transmis au prochain envoi |
| `PUT /api/boitiers/<id>/reglages` | site, en-tête `X-Cle-Admin` | change les réglages |

Une mesure contient (toutes les valeurs sont facultatives) : `t` (date en millisecondes, sinon l'heure du serveur), `eau_ce` (mS/cm), `eau_ph`, `eau_temp`, `sol_humidite` (% en volume), `sol_temp`, `sol_ce` (µS/cm), `sol_ph`, `sol_n`, `sol_p`, `sol_k` (mg/kg), `vanne`, `etat`, `motif`. Les valeurs absurdes sont ignorées.

## Tests

```bash
node --test verifications.mjs
```

## Avant une vraie mise en ligne

Ce prototype tourne sur un ordinateur du réseau local. Pour l'ouvrir sur Internet :

- **Protéger la lecture** : aujourd'hui, toute personne qui a l'adresse voit les mesures (seuls les ordres et les réglages demandent la clé). Ajouter des comptes avant de le publier.
- **Passer en https**, par exemple derrière Caddy sur un petit serveur ou un Raspberry Pi, et mettre le certificat racine dans le `config.h` du boîtier.
- **Une vraie base de données** au-delà de quelques parcelles : les mesures sont aujourd'hui des fichiers dans `donnees/` (30 jours gardés en mémoire). Un hébergement sans disque permanent, comme Vercel, demande une base de données (PostgreSQL) à la place des fichiers.
