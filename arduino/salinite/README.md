# Salinimètre agricole (Arduino)

Boîtier qui mesure la salinité de l'eau (puits, forage, marigot, eau d'irrigation) et dit si elle convient aux cultures : verdict FAO, voyants vert / jaune / rouge, et rendement attendu culture par culture sur l'écran et le moniteur série.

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

Plonger la sonde de conductivité **et** la sonde de température dans la même eau : la conductivité varie d'environ 2 % par degré, le programme la ramène à 25 °C.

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

## Lecture des résultats

**Voyants (classes FAO pour l'eau d'irrigation)**

| CE à 25 °C (mS/cm = dS/m) | Voyant | Signification |
|---|---|---|
| moins de 0,7 | vert | Eau bonne pour toutes les cultures |
| 0,7 à 3,0 | jaune | Restriction modérée : choisir des cultures tolérantes, irriguer plus pour lessiver le sel |
| 3,0 à 10 | rouge + bip | Restriction forte : seules les cultures très tolérantes |
| plus de 10 | rouge + bip aigu | Eau saumâtre ou de mer, inutilisable pour l'irrigation |

**Écran** : la première ligne affiche la conductivité et la température (`?` si la sonde de température n'est pas branchée ; 25 °C est alors utilisé). La deuxième ligne fait défiler le verdict puis chaque culture avec son rendement attendu :

```
CE2.41mS  25C
Tomate   89% --
```

`OK` = au moins 90 % du rendement, `--` = rendement réduit (50 – 89 %), `NON` = moins de 50 %, déconseillé.

**Moniteur série** : rapport complet toutes les 2 secondes (tension, CE, TDS en mg/L, salinité en g/L, rendement de chaque culture, nombre de cultures favorables).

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
- Ne pas laisser la sonde immergée en permanence ; la rincer après usage.
