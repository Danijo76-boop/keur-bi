# Boîtier connecté (ESP32)

Version connectée du salinimètre. Le boîtier mesure l'eau du réservoir et le sol, arrose tout seul, et envoie ses mesures toutes les 2 minutes au [tableau de bord](../tableau-de-bord/README.md), dont il reçoit les réglages et les ordres (« arroser », « arrêter »). Si Internet tombe, il continue d'arroser avec les derniers réglages reçus, gardés en mémoire.

L'Arduino Uno du [salinimètre](../salinite/README.md) n'a pas d'accès réseau ; l'ESP32 a le WiFi, coûte moins cher et se programme avec le même logiciel Arduino.

## Ce qu'il mesure

| Mesure | Capteur | Fiabilité |
|---|---|---|
| Salinité de l'eau | DFRobot DFR0300 (sonde K=1) | bonne, étalonner chaque mois |
| pH de l'eau | DFRobot SEN0161-V2 | bonne, étalonner chaque mois |
| Température de l'eau | DS18B20 étanche | bonne |
| Humidité, température, salinité et pH du sol | sonde de sol « 7 en 1 » RS485 (Modbus) | correcte, utile pour suivre l'évolution |
| Azote, phosphore, potassium | la même sonde | **indicative** : estimée à partir de la conductivité, ne remplace pas une analyse de sol |

## Matériel

| Élément | Prix indicatif |
|---|---|
| ESP32 DevKit (38 broches) | 4 000 – 6 000 FCFA |
| ADS1115 (convertisseur analogique 16 bits) | 2 000 – 3 000 FCFA |
| DFR0300 (salinité) + SEN0161-V2 (pH) | 15 000 – 25 000 FCFA chacun |
| DS18B20 étanche + résistance 4,7 kΩ | 1 500 – 3 000 FCFA |
| Sonde de sol 7 en 1 RS485 | 20 000 – 50 000 FCFA |
| Module RS485 **3,3 V** (MAX3485 ou équivalent) | 1 000 – 2 000 FCFA |
| Module relais compatible 3,3 V + électrovanne ou pompe 12 V + diode 1N4007 | voir le salinimètre |
| Batterie 12 V + convertisseur 12 V → 5 V (ou panneau solaire + régulateur) | selon le choix |
| Bouton poussoir, boîtier étanche | |

Pourquoi l'ADS1115 : le convertisseur intégré de l'ESP32 est peu précis et non linéaire. L'ADS1115 donne des mesures de salinité et de pH stables.

## Câblage

![Schéma du circuit du boîtier connecté](images/circuit.png)

Version vectorielle (agrandissable sans perte, pour imprimer) : [images/circuit.svg](images/circuit.svg).

| Composant | Broche | ESP32 |
|---|---|---|
| ADS1115 | VDD / GND / SDA / SCL / ADDR | 3V3 / GND / **21** / **22** / GND |
| DFR0300 | + / − / A | 3V3 / GND / **A0 de l'ADS1115** |
| SEN0161-V2 | + / − / A | 3V3 / GND / **A1 de l'ADS1115** |
| DS18B20 | rouge / noir / jaune | 3V3 / GND / **4** (+ 4,7 kΩ entre jaune et 3V3) |
| Module RS485 | VCC / GND / RO / DI / DE et RE reliés | 3V3 / GND / **16** / **17** / **18** |
| Sonde de sol | marron (+) / noir (−) / jaune (A) / bleu (B) | 12 V / GND commun / A du module / B du module |
| Relais | IN / VCC / GND | **26** / 5V (VIN) / GND |
| Bouton | une patte / l'autre | **27** / GND |
| Alimentation | sortie 5 V du convertisseur | VIN et GND |

Les couleurs des fils de la sonde de sol varient : se fier à sa notice. Les capteurs analogiques sont alimentés en 3,3 V pour ne jamais dépasser la tension admise par l'ADS1115. La partie 12 V (vanne, relais) se câble comme pour le [salinimètre](../salinite/README.md#partie-arrosage).

## Installation

1. Dans l'IDE Arduino : *Préférences → URL de gestionnaire de cartes supplémentaires* : `https://espressif.github.io/arduino-esp32/package_esp32_index.json`, puis installer « esp32 » dans le gestionnaire de cartes, et choisir la carte *ESP32 Dev Module*.
2. Bibliothèques : **ArduinoJson** (version 7), **Adafruit ADS1X15**, **OneWire**, **DallasTemperature**, **ModbusMaster** (Doc Walker).
3. Copier `config.exemple.h` en `config.h` et le remplir : réseau WiFi, adresse du serveur, clé du boîtier (affichée par le serveur). `config.h` contient des secrets : il n'est pas enregistré dans git.
4. Téléverser, ouvrir le moniteur série à 115 200 bauds, taper `ETAT`.

## Étalonnage

Moniteur série, sondes rincées à l'eau distillée :

- `CAL` : sonde de salinité et DS18B20 dans la solution 1,413 mS/cm.
- `PH7` puis `PH4` : sonde de pH dans la solution tampon pH 7, puis pH 4.
- `ENVOYER` : envoie tout de suite une mesure au serveur.

## Sonde de sol 7 en 1

Ces sondes parlent le protocole Modbus RTU sur un bus RS485. Le programme lit 7 registres à partir de l'adresse 0 (humidité ×0,1 %, température ×0,1 °C, conductivité en µS/cm, pH ×0,1, N, P, K en mg/kg), à 4 800 bauds, adresse 1 : c'est la carte la plus courante, mais **certains fabricants rangent les valeurs ailleurs**. Si `ETAT` indique « pas de réponse » ou des valeurs absurdes, vérifier dans la notice du vendeur l'adresse, la vitesse et la table des registres, puis ajuster `SOL_ADRESSE`, `SOL_VITESSE` et `SOL_REGISTRE_DEBUT` dans `esp32-connecte.ino`.

Planter la sonde verticalement, toutes les tiges dans la terre, à la profondeur des racines, en tassant bien la terre autour : une poche d'air fausse toutes les mesures.

## Connexion au réseau

| Situation | Solution |
|---|---|
| Champ près d'une maison avec box | WiFi direct (ce programme) |
| Champ isolé | routeur 4G avec une carte SIM data, l'ESP32 s'y connecte en WiFi (rien à changer dans le programme) ; ou module SIM7600 directement sur l'ESP32 (programme à adapter) |
| Plusieurs parcelles éloignées | un boîtier LoRa par parcelle et une passerelle reliée à Internet (programme à adapter) |

Le volume de données est faible : une mesure fait environ 300 octets, soit moins de 10 Mo par mois à raison d'une mesure toutes les 2 minutes.

## Arrosage

La logique est dans `logique.h`, testée sur ordinateur (même comportement que le salinimètre) :

- arrosage par impulsions et pauses quand la réserve en eau du sol passe sous le seuil ;
- réserve calculée à partir de l'humidité de la sonde et du type de sol choisi dans le tableau de bord (0 % au point de flétrissement, 100 % à la capacité au champ) ;
- pas d'arrosage automatique avec une eau au-dessus de 3 mS/cm, un peu plus d'eau entre 0,7 et 3 mS/cm pour chasser le sel ;
- 60 minutes au maximum par 24 h ; alarme après 4 impulsions sans effet (réservoir vide, pompe en panne) ;
- bouton : arroser une impulsion, arrêter (pause d'une heure), ou acquitter l'alarme.

## Limites de ce prototype

- Pas encore essayé sur du matériel réel : la logique d'arrosage est testée, la partie capteurs et réseau est à valider au premier montage.
- Les mesures prises pendant une coupure d'Internet ne sont pas gardées pour être renvoyées plus tard.
