# Salinimètre et arrosage automatique (Arduino)

Boîtier qui :

1. mesure la salinité de l'eau (puits, forage, marigot, réservoir) et dit si elle convient aux cultures : verdict FAO, voyants vert / jaune / rouge, rendement attendu culture par culture ;
2. mesure l'humidité du sol et **arrose tout seul** selon le type de sol (dior, deck-dior, deck), en refusant d'arroser avec une eau trop salée.

La partie arrosage est facultative : sans capteur de sol ni relais, le boîtier reste un simple salinimètre (l'écran affichera alors une humidité sans signification ou `SolERR  BLOQUE`, sans conséquence).

Ce projet est indépendant de l'application web du dépôt.

## Matériel

| Élément | Référence conseillée | Prix indicatif |
|---|---|---|
| Carte | Arduino Uno (ou Nano) | 5 000 – 15 000 FCFA |
| Capteur de conductivité | DFRobot **DFR0300** (sonde K=1, 0 – 20 mS/cm, livré avec solution étalon 1,413 mS/cm) | 15 000 – 25 000 FCFA |
| Sonde de température | DS18B20 étanche + résistance 4,7 kΩ | 1 500 – 3 000 FCFA |
| Écran | LCD 16×2 avec module I2C | 3 000 – 5 000 FCFA |
| Voyants | LED verte, jaune, rouge + 3 résistances 220 Ω | < 500 FCFA |
| Alarme | Buzzer actif ou passif 5 V | < 500 FCFA |
| **Arrosage** | | |
| Capteur d'humidité du sol | capacitif v1.2 ou v2.0 (pas le modèle à deux fourches métalliques, qui rouille en quelques semaines) | 1 500 – 3 000 FCFA |
| Relais | module relais 1 voie 5 V | 1 000 – 2 000 FCFA |
| Vanne ou pompe | électrovanne 12 V DC normalement fermée (réservoir en hauteur) ou petite pompe 12 V | 5 000 – 15 000 FCFA |
| Diode | 1N4007, en parallèle sur la vanne ou la pompe | < 100 FCFA |
| Alimentation 12 V | batterie 12 V, adaptateur secteur, ou panneau solaire + régulateur + batterie | selon le choix |
| Bouton | bouton poussoir | < 200 FCFA |

Pourquoi la DFR0300 et pas un capteur « TDS » bon marché : les capteurs TDS saturent vers 1 000 mg/L (~1,5 mS/cm), alors que les eaux salées du Saloum, du delta ou des Niayes dépassent souvent 3 mS/cm. La DFR0300 mesure jusqu'à 20 mS/cm.

## Câblage

![Schéma de câblage du salinimètre](images/cablage.png)

Version vectorielle (agrandissable sans perte) : [images/cablage.svg](images/cablage.svg).

| Composant | Broche du composant | Arduino |
|---|---|---|
| DFR0300 | + / − / A | 5V / GND / **A0** |
| DS18B20 | rouge / noir / jaune (données) | 5V / GND / **D2** |
| Résistance 4,7 kΩ | entre le fil jaune et le 5V | |
| LCD I2C | VCC / GND / SDA / SCL | 5V / GND / A4 / A5 |
| LED verte | anode via 220 Ω, cathode à GND | **D5** |
| LED jaune | idem | **D6** |
| LED rouge | idem | **D7** |
| Buzzer | + / − | **D8** / GND |

Plonger la sonde de conductivité **et** la sonde de température dans la même eau : la conductivité varie d'environ 2 % par degré, le programme la ramène à 25 °C. Avec l'arrosage automatique, c'est l'eau du réservoir qui sert à arroser.

### Partie arrosage

![Schéma de câblage de l'arrosage automatique](images/arrosage.png)

Version vectorielle : [images/arrosage.svg](images/arrosage.svg).

| Composant | Broche du composant | Branché sur |
|---|---|---|
| Capteur de sol | A (AOUT) / + (VCC) / − (GND) | **A1** / 5V / GND |
| Module relais | IN / VCC / GND | **D9** / 5V / GND |
| Bouton | une patte / l'autre | **D3** / GND |
| Batterie 12 V | + | + de la vanne |
| Vanne | − | COM du relais |
| Relais | NO | − de la batterie |
| Diode 1N4007 | bague (cathode) / autre patte | + de la vanne / − de la vanne |

Le 12 V ne touche jamais l'Arduino : il passe uniquement par les contacts du relais. La diode protège le relais et évite que l'Arduino redémarre à chaque fermeture de la vanne. Si l'Arduino est alimenté par la même batterie, passer par un petit convertisseur 12 V → 5 V (ou la prise jack de l'Uno, qui accepte 7 – 12 V).

Planter le capteur de sol verticalement, à la profondeur des racines (10 – 15 cm pour le maraîchage), à 10 – 20 cm d'un goutteur, jamais juste dessous. Ne pas enterrer le haut du capteur (les composants électroniques ne sont pas étanches) ; un peu de vernis ou de gaine thermo sur les bords prolonge sa vie.

## Installation du programme

1. Installer l'IDE Arduino (arduino.cc).
2. Menu *Outils → Gérer les bibliothèques*, installer : **OneWire**, **DallasTemperature**, **LiquidCrystal I2C** (Frank de Brabander).
3. Ouvrir `salinite.ino`, choisir la carte *Arduino Uno* et le port, téléverser.
4. Si l'écran reste vide ou affiche des carrés : remplacer `0x27` par `0x3F` dans `ADRESSE_LCD`, et régler le contraste (petite vis bleue derrière l'écran).

## Étalonnage (à faire au premier usage, puis une fois par mois)

1. Rincer la sonde à l'eau distillée, l'essuyer.
2. La plonger avec la sonde de température dans la solution étalon **1,413 mS/cm**, attendre 1 minute.
3. Ouvrir le moniteur série (9600 bauds, fin de ligne « Nouvelle ligne »), taper `CAL` puis Entrée.
4. Le facteur K est enregistré dans la carte et conservé après coupure. `RESET` revient à la valeur d'usine.

## Mise en route de l'arrosage

À faire une fois, avec la terre du champ, depuis le moniteur série :

1. **Type de sol** : taper `SOL DIOR` (sableux), `SOL DECKDIOR` (intermédiaire) ou `SOL DECK` (argileux, sols de bas-fonds).
2. **Sol sec** : planter le capteur dans un seau de terre du champ bien sèche, taper `SEC`.
3. **Sol mouillé** : arroser ce seau jusqu'à ce que l'eau ne s'infiltre plus, attendre 10 minutes, taper `MOUILLE`.

Ces réglages sont conservés après coupure. L'humidité affichée va de 0 % (terre sèche) à 100 % (terre gorgée d'eau). Taper `ETAT` pour voir l'humidité, les seuils et l'état de l'arrosage.

### Comment il arrose

Quand l'humidité passe sous le seuil de départ, la vanne s'ouvre pour une **impulsion**, puis se ferme pendant une **pause** pour laisser l'eau descendre jusqu'au capteur. Il recommence jusqu'au seuil d'arrêt. Arroser par impulsions évite le ruissellement sur sol argileux et les pertes en profondeur sur sol sableux.

| Sol | Arrose sous | Arrête à | Impulsion | Pause |
|---|---|---|---|---|
| Dior (sableux) | 50 % | 80 % | 4 min | 6 min |
| Deck-dior (intermédiaire) | 40 % | 75 % | 5 min | 15 min |
| Deck (argileux) | 35 % | 70 % | 3 min | 25 min |

Ces valeurs sont un point de départ. Les ajuster dans le tableau `SOLS[]` de `salinite.ino` après quelques jours d'observation : si les plantes flétrissent avant l'arrosage, monter le seuil de départ ; si l'eau stagne, baisser le seuil d'arrêt ou allonger la pause. Les durées d'impulsion dépendent aussi du débit de la vanne et du nombre de goutteurs.

### Sécurités

| Situation | Réaction |
|---|---|
| Eau du réservoir à plus de 3 mS/cm | pas d'arrosage automatique, bip (réglable : `BLOQUER_EAU_SALEE`) |
| Eau entre 0,7 et 3 mS/cm | seuil d'arrêt relevé de 5 points, pour chasser le sel sous les racines |
| Capteur de sol débranché ou sorti de terre | arrosage coupé, `SolERR` à l'écran |
| Plus de 60 min de vanne ouverte en 24 h | arrosage coupé jusqu'au lendemain (`MAX_ARROSAGE_JOUR_MIN`) |
| 4 impulsions sans que l'humidité ne monte | **alarme** : réservoir vide, vanne bouchée ou pompe en panne. Arrosage bloqué jusqu'à l'appui sur le bouton |
| Pluie pendant un blocage | le blocage se lève tout seul si le sol n'a plus besoin d'eau |

### Bouton

- Vanne fermée : arroser **une impulsion** tout de suite (arrosage manuel, sans tenir compte des capteurs).
- Vanne ouverte : **arrêter**, et suspendre l'automatique pendant 1 heure.
- Alarme en cours : **acquitter** l'alarme.

Mêmes actions au moniteur série : `ARROSER`, `STOP`.

## Lecture des résultats

**Voyants (classes FAO pour l'eau d'irrigation)**

| CE à 25 °C (mS/cm = dS/m) | Voyant | Signification |
|---|---|---|
| moins de 0,7 | vert | Eau bonne pour toutes les cultures |
| 0,7 à 3,0 | jaune | Restriction modérée : choisir des cultures tolérantes, irriguer plus pour lessiver le sel |
| 3,0 à 10 | rouge + bip | Restriction forte : seules les cultures très tolérantes |
| plus de 10 | rouge + bip aigu | Eau saumâtre ou de mer, inutilisable pour l'irrigation |

**Écran** : la première ligne donne l'humidité du sol et l'état de l'arrosage, avec le temps restant de l'étape en cours :

```
Sol 42% repos       en attente
Sol 42% ARR 3:12    arrosage automatique, impulsion en cours
Sol 42% MAN 3:12    arrosage manuel (bouton)
Sol 55% inf 8:30    pause d'infiltration
Sol 30% BLOQUE      arrosage bloqué (motif sur la 2e ligne)
Sol 30% PAUSE59m    arrêté au bouton
```

La deuxième ligne fait défiler : conductivité et température (`?` si la sonde de température n'est pas branchée ; 25 °C est alors utilisé), verdict FAO, type de sol et seuils, motif du blocage s'il y en a un, puis chaque culture avec son rendement attendu :

```
CE2.41mS  25C
Tomate   89% --
```

`OK` = au moins 90 % du rendement, `--` = rendement réduit (50 – 89 %), `NON` = moins de 50 %, déconseillé.

**Moniteur série** : rapport sur l'eau toutes les 10 minutes (tension, CE, TDS en mg/L, salinité en g/L, rendement de chaque culture ; `MESURE` pour en forcer un), rapport sur le sol toutes les 30 secondes (humidité, seuils, état, minutes arrosées sur 24 h). `AIDE` liste toutes les commandes.

## Seuils de tolérance des cultures

Conductivité de l'eau d'irrigation donnant 100 % et 50 % du rendement (FAO, Ayers & Westcot 1985, *Water quality for agriculture*, tableau 4). Entre les deux, le rendement baisse de façon linéaire.

| Culture | 100 % jusqu'à | 50 % à |
|---|---|---|
| Haricot | 0,7 | 2,4 |
| Carotte | 0,7 | 3,1 |
| Oignon | 0,8 | 2,9 |
| Patate douce | 1,0 | 4,0 |
| Maïs | 1,1 | 3,9 |
| Pomme de terre | 1,1 | 3,9 |
| Chou | 1,2 | 4,6 |
| Tomate | 1,7 | 5,0 |
| Riz | 2,0 | 4,8 |
| Arachide | 2,1 | 3,3 |
| Sorgho | 4,5 | 6,7 |
| Coton | 5,1 | 12,0 |

Pour ajouter une culture, compléter le tableau `CULTURES[]` dans `salinite.ino` (nom de 8 caractères maximum).

## Limites

- L'appareil mesure l'**eau**. Pour un sol, mélanger 1 volume de terre sèche et 5 volumes d'eau distillée, agiter, laisser reposer 30 minutes et mesurer l'eau claire (méthode 1:5) ; les seuils ci-dessus ne s'appliquent alors pas directement (la CE 1:5 est environ 5 à 8 fois plus faible que la salinité réelle du sol, selon la texture).
- La salinité en g/L est une approximation (CE × 0,64) ; elle dépend de la composition des sels.
- Le sodium (SAR), le bore et les chlorures peuvent poser problème même quand la CE est correcte : en cas de doute, faire analyser l'eau en laboratoire.
- La sonde de conductivité fournie avec la DFR0300 est une sonde de laboratoire : laissée en permanence dans le réservoir, elle s'encrasse. La sortir, la rincer et la réétalonner chaque mois, ou la remplacer par une sonde de conductivité de qualité industrielle prévue pour l'immersion permanente.
- Le boîtier n'a pas d'horloge : il peut arroser en plein midi, quand l'évaporation est la plus forte. Pour n'arroser que tôt le matin et en fin de journée, ajouter un module horloge DS3231.
- Mettre l'électronique dans un boîtier étanche, à l'ombre ; seuls les capteurs et la vanne vont dehors.
