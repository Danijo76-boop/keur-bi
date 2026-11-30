/*
 * Salinimètre et arrosage automatique — Arduino Uno
 * -------------------------------------------------
 * 1. Mesure la salinité de l'eau du réservoir (conductivité corrigée à 25 °C),
 *    donne le verdict FAO et le rendement attendu par culture.
 * 2. Mesure l'humidité du sol et arrose automatiquement selon le type de sol
 *    (sableux « dior », intermédiaire « deck-dior », argileux « deck »),
 *    par impulsions séparées de pauses pour laisser l'eau s'infiltrer.
 * 3. Refuse d'arroser avec une eau trop salée, limite la durée d'arrosage par
 *    jour et coupe tout si l'arrosage n'a pas d'effet (réservoir vide, pompe
 *    en panne, capteur sorti du sol).
 *
 * Matériel (voir README.md pour le câblage) :
 *   - Capteur de conductivité DFRobot DFR0300 (dans le réservoir)   -> A0
 *   - Capteur capacitif d'humidité du sol v1.2 / v2.0                -> A1
 *   - Sonde de température étanche DS18B20 (+ résistance 4,7 kΩ)     -> D2
 *   - Bouton poussoir (vers GND)                                     -> D3
 *   - LED verte D5, jaune D6, rouge D7, buzzer D8
 *   - Module relais 5 V qui commande l'électrovanne ou la pompe 12 V -> D9
 *   - Écran LCD 16x2 I2C (adresse 0x27 ou 0x3F)                      -> SDA/SCL
 *
 * Bibliothèques : OneWire, DallasTemperature, LiquidCrystal I2C (Frank de Brabander)
 *
 * Bouton : appui court = arroser une impulsion (ou arrêter l'arrosage en cours,
 * ce qui suspend l'automatique 1 heure, ou acquitter une alarme).
 * Moniteur série (9600 bauds, « Nouvelle ligne ») : taper AIDE.
 */

#include <EEPROM.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// ---------- Broches ----------
const uint8_t PIN_CE       = A0;
const uint8_t PIN_SOL      = A1;
const uint8_t PIN_TEMP     = 2;
const uint8_t PIN_BOUTON   = 3;
const uint8_t PIN_LED_VERT = 5;
const uint8_t PIN_LED_JAUN = 6;
const uint8_t PIN_LED_ROUG = 7;
const uint8_t PIN_BUZZER   = 8;
const uint8_t PIN_RELAIS   = 9;

// ---------- Réglages généraux ----------
const uint8_t  ADRESSE_LCD       = 0x27;  // essayer 0x3F si l'écran reste vide
const bool     RELAIS_ACTIF_BAS  = true;  // la plupart des modules relais s'activent à LOW
const float    TENSION_REF_MV    = 5000.0;
const float    RES2              = 820.0; // constantes de la carte DFR0300
const float    ECREF             = 200.0;
const float    COEF_TEMP         = 0.0185;
const float    ETALON_MS_CM      = 1.413;
const float    TEMP_DEFAUT       = 25.0;
const uint8_t  NB_ECHANTILLONS   = 31;

const unsigned long PERIODE_SALINITE = 10UL * 60 * 1000; // l'eau du réservoir change lentement
const unsigned long PERIODE_SOL      = 1000;
const unsigned long PERIODE_RAPPORT  = 30000;
const unsigned long PERIODE_ECRAN    = 2500;
const unsigned long JOUR             = 24UL * 3600 * 1000;
const unsigned long PAUSE_MANUELLE   = 60UL * 60 * 1000;

// ---------- Réglages de l'arrosage ----------
const bool    BLOQUER_EAU_SALEE     = true; // ne jamais arroser automatiquement au-dessus de 3 mS/cm
const uint8_t MAX_ARROSAGE_JOUR_MIN = 60;   // sécurité : durée totale de vanne ouverte par 24 h
const uint8_t CYCLES_SANS_EFFET     = 4;    // impulsions consécutives…
const uint8_t GAIN_MINIMUM          = 5;    // …sans gagner au moins 5 points d'humidité = alarme
const uint8_t BONUS_LESSIVAGE       = 5;    // eau un peu salée : arroser un peu plus pour chasser le sel
const int16_t SOL_SEC_DEFAUT        = 520;  // valeurs typiques d'un capteur capacitif v1.2
const int16_t SOL_MOUILLE_DEFAUT    = 260;

// Comportement selon le type de sol. Humidité en % entre « sol sec » (0 %)
// et « sol gorgé d'eau » (100 %), mesurés lors de l'étalonnage SEC / MOUILLE.
struct TypeSol {
  const char *nom;
  const char *court;     // 8 caractères max pour l'écran
  uint8_t debut;         // on commence à arroser sous ce seuil
  uint8_t fin;           // on arrête au-dessus de ce seuil
  uint8_t impulsionMin;  // durée d'une impulsion d'arrosage
  uint8_t pauseMin;      // attente entre deux impulsions (infiltration)
};

const TypeSol SOLS[] = {
  // le sable retient peu l'eau mais l'absorbe vite : arrosages courts et rapprochés
  {"sableux (dior)",            "Dior",     50, 80, 4,  6},
  {"intermediaire (deck-dior)", "DeckDior", 40, 75, 5, 15},
  // l'argile retient l'eau mais l'absorbe lentement : impulsions courtes, longues pauses
  {"argileux (deck)",           "Deck",     35, 70, 3, 25},
};
const uint8_t NB_SOLS = sizeof(SOLS) / sizeof(SOLS[0]);

// ---------- Seuils FAO pour l'eau d'irrigation (mS/cm = dS/m) ----------
const float SEUIL_AUCUNE_RESTRICTION = 0.7;
const float SEUIL_RESTRICTION_FORTE  = 3.0;
const float SEUIL_EAU_SALEE          = 10.0;

// ---------- Tolérance des cultures (FAO, Ayers & Westcot 1985, tableau 4) ----------
struct Culture {
  const char *nom;
  float ce100;  // CE de l'eau d'irrigation donnant 100 % du rendement
  float ce50;   // … et 50 %
};

const Culture CULTURES[] = {
  {"Haricot",  0.7, 2.4},
  {"Carotte",  0.7, 3.1},
  {"Oignon",   0.8, 2.9},
  {"Pat.douc", 1.0, 4.0},
  {"Mais",     1.1, 3.9},
  {"P.terre",  1.1, 3.9},
  {"Chou",     1.2, 4.6},
  {"Tomate",   1.7, 5.0},
  {"Riz",      2.0, 4.8},
  {"Arachide", 2.1, 3.3},
  {"Sorgho",   4.5, 6.7},
  {"Coton",    5.1, 12.0},
};
const uint8_t NB_CULTURES = sizeof(CULTURES) / sizeof(CULTURES[0]);

// ---------- EEPROM ----------
const int     ADR_KVALEUR   = 0;  // float
const int     ADR_SIGNE     = 4;
const int     ADR_TYPE_SOL  = 5;  // uint8_t
const int     ADR_SOL_SEC   = 6;  // int16_t
const int     ADR_SOL_MOUIL = 8;  // int16_t
const int     ADR_SIGNE_SOL = 10;
const uint8_t SIGNE_OK      = 0xA5;

// ---------- Objets ----------
OneWire           busOneWire(PIN_TEMP);
DallasTemperature sondeTemp(&busOneWire);
LiquidCrystal_I2C lcd(ADRESSE_LCD, 16, 2);

// ---------- État de la salinité ----------
float   kValeur     = 1.0;
float   tensionMv   = 0;
float   temperature = TEMP_DEFAUT;
bool    sondeTempOk = false;
float   ce25        = 0;
uint8_t classe      = 0;  // 0 bonne, 1 modérée, 2 forte, 3 eau salée

// ---------- État du sol et de l'arrosage ----------
enum Etat  : uint8_t { REPOS, ARROSAGE, INFILTRATION, BLOQUE };
enum Motif : uint8_t { AUCUN, EAU_SALEE, CAPTEUR_SOL, QUOTA, SANS_EFFET, PAUSE };

uint8_t typeSol    = 0;
int16_t solSec     = SOL_SEC_DEFAUT;
int16_t solMouille = SOL_MOUILLE_DEFAUT;
int     brutSol    = 0;
int     humidite   = 0;     // 0..100 %
bool    solOk      = false;

Etat    etat         = REPOS;
Motif   motif        = AUCUN;
bool    manuel       = false;
bool    vanneOuverte = false;
unsigned long debutEtat    = 0;
unsigned long debutJour    = 0;
unsigned long arroseJourMs = 0;  // vanne ouverte depuis debutJour (impulsion en cours exclue)
uint8_t cycles             = 0;  // impulsions depuis le début du cycle d'arrosage
int     humiditeDebutCycle = 0;

// ---------- Divers ----------
unsigned long derniereSalinite = 0;
unsigned long dernierSol       = 0;
unsigned long dernierRapport   = 0;
unsigned long dernierePage     = 0;
uint8_t page = 0;
bool    boutonPrecedent = HIGH;
unsigned long dernierBouton = 0;
String  commande;

const char *texteMotif(Motif m);
void mesurerSalinite();

// =====================================================================
// Calculs (sans dépendance matérielle)
// =====================================================================

float ceBrute(float mv) {
  return 1000.0 * mv / RES2 / ECREF;
}

float ceCompensee(float mv, float tempC, float k) {
  float ce = ceBrute(mv) * k;
  return ce / (1.0 + COEF_TEMP * (tempC - 25.0));
}

uint8_t classeEau(float ce) {
  if (ce < SEUIL_AUCUNE_RESTRICTION) return 0;
  if (ce <= SEUIL_RESTRICTION_FORTE) return 1;
  if (ce < SEUIL_EAU_SALEE)          return 2;
  return 3;
}

uint8_t rendement(const Culture &c, float ce) {
  if (ce <= c.ce100) return 100;
  float r = 100.0 - 50.0 * (ce - c.ce100) / (c.ce50 - c.ce100);
  if (r < 0) r = 0;
  return (uint8_t)(r + 0.5);
}

float tds(float ce)      { return ce * 640.0; }
float salinite(float ce) { return ce * 0.64; }

// Humidité en % : 0 = sol sec, 100 = sol gorgé d'eau (peut sortir de 0..100).
long humiditeBrute(int brut, int sec, int mouille) {
  if (sec == mouille) return -100;
  return (long)(sec - brut) * 100L / (sec - mouille);
}

// Capteur débranché, coupé ou sorti du sol : valeur absurde.
bool lectureSolPlausible(int brut, long h) {
  return brut > 30 && brut < 1000 && h > -25 && h < 125;
}

// Seuil d'arrêt : un peu plus d'eau si elle est légèrement salée (lessivage).
uint8_t seuilFin(uint8_t type, uint8_t classeEauActuelle) {
  uint8_t fin = SOLS[type].fin;
  if (classeEauActuelle == 1) fin += BONUS_LESSIVAGE;
  return fin > 95 ? 95 : fin;
}

// Raison d'interdire l'arrosage automatique (AUCUN si tout va bien).
Motif motifBlocage(bool capteurOk, uint8_t classeEauActuelle, unsigned long arroseMs) {
  if (!capteurOk) return CAPTEUR_SOL;
  if (BLOQUER_EAU_SALEE && classeEauActuelle >= 2) return EAU_SALEE;
  if (arroseMs >= (unsigned long)MAX_ARROSAGE_JOUR_MIN * 60000UL) return QUOTA;
  return AUCUN;
}

// =====================================================================
// Matériel
// =====================================================================

int mediane(uint8_t broche) {
  int v[NB_ECHANTILLONS];
  for (uint8_t i = 0; i < NB_ECHANTILLONS; i++) {
    v[i] = analogRead(broche);
    delay(2);
  }
  for (uint8_t i = 1; i < NB_ECHANTILLONS; i++) {
    int x = v[i];
    int8_t j = i - 1;
    while (j >= 0 && v[j] > x) { v[j + 1] = v[j]; j--; }
    v[j + 1] = x;
  }
  return v[NB_ECHANTILLONS / 2];
}

float lireTensionCeMv() {
  return mediane(PIN_CE) * TENSION_REF_MV / 1024.0;
}

void lireTemperature() {
  sondeTemp.requestTemperatures();
  float t = sondeTemp.getTempCByIndex(0);
  sondeTempOk = (t != DEVICE_DISCONNECTED_C && t > -10 && t < 60);
  temperature = sondeTempOk ? t : TEMP_DEFAUT;
}

void lireSol() {
  brutSol = mediane(PIN_SOL);
  long h = humiditeBrute(brutSol, solSec, solMouille);
  solOk = lectureSolPlausible(brutSol, h);
  humidite = h < 0 ? 0 : (h > 100 ? 100 : (int)h);
}

void vanne(bool ouvrir) {
  vanneOuverte = ouvrir;
  digitalWrite(PIN_RELAIS, (ouvrir != RELAIS_ACTIF_BAS) ? HIGH : LOW);
}

void bip(int frequence, int duree) {
  tone(PIN_BUZZER, frequence, duree);
}

void chargerReglages() {
  float k;
  EEPROM.get(ADR_KVALEUR, k);
  kValeur = (EEPROM.read(ADR_SIGNE) == SIGNE_OK && k > 0.5 && k < 1.5) ? k : 1.0;

  if (EEPROM.read(ADR_SIGNE_SOL) == SIGNE_OK) {
    uint8_t t = EEPROM.read(ADR_TYPE_SOL);
    typeSol = t < NB_SOLS ? t : 0;
    EEPROM.get(ADR_SOL_SEC, solSec);
    EEPROM.get(ADR_SOL_MOUIL, solMouille);
  }
}

void enregistrerSol() {
  EEPROM.write(ADR_TYPE_SOL, typeSol);
  EEPROM.put(ADR_SOL_SEC, solSec);
  EEPROM.put(ADR_SOL_MOUIL, solMouille);
  EEPROM.write(ADR_SIGNE_SOL, SIGNE_OK);
}

void enregistrerEtalonnage(float k) {
  EEPROM.put(ADR_KVALEUR, k);
  EEPROM.write(ADR_SIGNE, SIGNE_OK);
  kValeur = k;
}

void afficherVoyants() {
  digitalWrite(PIN_LED_VERT, classe == 0);
  digitalWrite(PIN_LED_JAUN, classe == 1);
  digitalWrite(PIN_LED_ROUG, classe >= 2);
}

// =====================================================================
// Arrosage
// =====================================================================

void changerEtat(Etat nouvel, unsigned long maintenant) {
  if (etat == ARROSAGE) arroseJourMs += maintenant - debutEtat;
  etat = nouvel;
  debutEtat = maintenant;
  vanne(nouvel == ARROSAGE);
  if (nouvel != ARROSAGE) manuel = false;
}

void bloquer(Motif m, unsigned long maintenant) {
  if (etat == BLOQUE && motif == m) return;
  motif = m;
  changerEtat(BLOQUE, maintenant);
  if (m != PAUSE) bip(m == SANS_EFFET ? 2500 : 1200, 400);
  Serial.print(F(">> Arrosage bloque : "));
  Serial.println(texteMotif(m));
}

void lancerArrosageManuel(unsigned long maintenant) {
  motif = AUCUN;
  changerEtat(ARROSAGE, maintenant);
  manuel = true;
  Serial.println(F(">> Arrosage manuel (une impulsion)"));
}

void arreter(unsigned long maintenant) {
  motif = PAUSE;
  changerEtat(BLOQUE, maintenant);
  Serial.println(F(">> Arrosage arrete, automatique suspendu 1 heure"));
}

void gererArrosage(unsigned long maintenant) {
  if (maintenant - debutJour >= JOUR) {
    debutJour = maintenant;
    arroseJourMs = 0;
  }

  const TypeSol &s = SOLS[typeSol];
  uint8_t fin = seuilFin(typeSol, classe);
  unsigned long ecoule = maintenant - debutEtat;
  unsigned long enCours = (etat == ARROSAGE) ? ecoule : 0;
  Motif m = motifBlocage(solOk, classe, arroseJourMs + enCours);

  // L'arrosage manuel ignore les capteurs, mais ne dure qu'une impulsion.
  if (manuel) {
    if (ecoule >= (unsigned long)s.impulsionMin * 60000UL) changerEtat(REPOS, maintenant);
    return;
  }

  if (m == CAPTEUR_SOL && etat != BLOQUE) { bloquer(m, maintenant); return; }

  switch (etat) {
    case REPOS:
      if (humidite < s.debut) {
        if (m != AUCUN) { bloquer(m, maintenant); break; }
        cycles = 0;
        humiditeDebutCycle = humidite;
        changerEtat(ARROSAGE, maintenant);
        Serial.println(F(">> Sol trop sec : debut d'arrosage"));
      }
      break;

    case ARROSAGE:
      if (m != AUCUN)      { bloquer(m, maintenant); break; }
      if (humidite >= fin) { changerEtat(REPOS, maintenant); Serial.println(F(">> Sol humide : arrosage termine")); break; }
      if (ecoule >= (unsigned long)s.impulsionMin * 60000UL) {
        cycles++;
        changerEtat(INFILTRATION, maintenant);
      }
      break;

    case INFILTRATION:
      if (humidite >= fin) { changerEtat(REPOS, maintenant); Serial.println(F(">> Sol humide : arrosage termine")); break; }
      if (ecoule >= (unsigned long)s.pauseMin * 60000UL) {
        if (cycles >= CYCLES_SANS_EFFET && humidite - humiditeDebutCycle < GAIN_MINIMUM) {
          bloquer(SANS_EFFET, maintenant);
        } else if (m != AUCUN) {
          bloquer(m, maintenant);
        } else {
          changerEtat(ARROSAGE, maintenant);
        }
      }
      break;

    case BLOQUE:
      if (motif == SANS_EFFET) break;  // attend l'appui sur le bouton
      if (motif == PAUSE) {
        if (ecoule >= PAUSE_MANUELLE) { motif = AUCUN; changerEtat(REPOS, maintenant); }
        break;
      }
      // l'obstacle a disparu, ou le sol n'a plus besoin d'eau (pluie)
      if (m == AUCUN || (m != CAPTEUR_SOL && humidite >= s.debut)) {
        motif = AUCUN;
        changerEtat(REPOS, maintenant);
      }
      break;
  }
}

void appuiBouton(unsigned long maintenant) {
  if (etat == BLOQUE && motif != PAUSE) {
    motif = AUCUN;
    changerEtat(REPOS, maintenant);
    Serial.println(F(">> Alarme acquittee"));
  } else if (vanneOuverte) {
    arreter(maintenant);
  } else {
    lancerArrosageManuel(maintenant);
  }
}

void lireBouton(unsigned long maintenant) {
  bool b = digitalRead(PIN_BOUTON);
  if (b != boutonPrecedent && maintenant - dernierBouton > 50) {
    dernierBouton = maintenant;
    boutonPrecedent = b;
    if (b == LOW) appuiBouton(maintenant);
  }
}

// =====================================================================
// Textes
// =====================================================================

const char *texteClasse(uint8_t c) {
  switch (c) {
    case 0:  return "Eau bonne";
    case 1:  return "Restr. moderee";
    case 2:  return "Restr. forte";
    default: return "Eau salee !";
  }
}

const char *texteMotif(Motif m) {
  switch (m) {
    case EAU_SALEE:   return "Eau trop salee";
    case CAPTEUR_SOL: return "Capteur sol HS";
    case QUOTA:       return "Quota jour fini";
    case SANS_EFFET:  return "Pas d'eau ?";
    case PAUSE:       return "Pause manuelle";
    default:          return "";
  }
}

const char *texteEtat() {
  switch (etat) {
    case REPOS:        return "repos";
    case ARROSAGE:     return manuel ? "arrosage manuel" : "arrosage";
    case INFILTRATION: return "infiltration";
    default:           return "bloque";
  }
}

// Temps restant de l'étape en cours, en secondes.
unsigned long resteSecondes(unsigned long maintenant) {
  const TypeSol &s = SOLS[typeSol];
  unsigned long duree = 0;
  if (etat == ARROSAGE)     duree = (unsigned long)s.impulsionMin * 60000UL;
  if (etat == INFILTRATION) duree = (unsigned long)s.pauseMin * 60000UL;
  if (etat == BLOQUE && motif == PAUSE) duree = PAUSE_MANUELLE;
  unsigned long ecoule = maintenant - debutEtat;
  return ecoule >= duree ? 0 : (duree - ecoule) / 1000;
}

// =====================================================================
// Écran : ligne 1 = sol et arrosage, ligne 2 = pages tournantes
// =====================================================================

void ligne(uint8_t n, const char *texte) {
  lcd.setCursor(0, n);
  uint8_t i = 0;
  for (; texte[i] && i < 16; i++) lcd.print(texte[i]);
  for (; i < 16; i++) lcd.print(' ');
}

void ligneSol(char *l, size_t taille, unsigned long maintenant) {
  char hum[6];
  if (solOk) snprintf(hum, sizeof(hum), "%3d%%", humidite);
  else       snprintf(hum, sizeof(hum), "ERR ");
  unsigned long r = resteSecondes(maintenant);
  unsigned int mn = r / 60, sc = r % 60;
  switch (etat) {
    case ARROSAGE:     snprintf(l, taille, "Sol%s %s %u:%02u", hum, manuel ? "MAN" : "ARR", mn, sc); break;
    case INFILTRATION: snprintf(l, taille, "Sol%s inf %u:%02u", hum, mn, sc); break;
    case BLOQUE:
      if (motif == PAUSE) snprintf(l, taille, "Sol%s PAUSE%um", hum, mn + 1);
      else                snprintf(l, taille, "Sol%s BLOQUE", hum);
      break;
    default:           snprintf(l, taille, "Sol%s repos", hum); break;
  }
}

// Remplit la page n de la ligne 2 ; renvoie false si la page est à sauter.
bool pageInfo(uint8_t n, char *l, size_t taille) {
  char nombre[8], t[6];
  switch (n) {
    case 0:
      dtostrf(ce25, 4, 2, nombre);
      dtostrf(temperature, 3, 0, t);
      snprintf(l, taille, "CE%smS %sC%s", nombre, t, sondeTempOk ? "" : "?");
      return true;
    case 1:
      snprintf(l, taille, "%s", texteClasse(classe));
      return true;
    case 2:
      snprintf(l, taille, "%s %u-%u%%", SOLS[typeSol].court, SOLS[typeSol].debut, seuilFin(typeSol, classe));
      return true;
    case 3:
      if (etat != BLOQUE) return false;
      snprintf(l, taille, "!%s", texteMotif(motif));
      return true;
    default: {
      const Culture &c = CULTURES[n - 4];
      uint8_t r = rendement(c, ce25);
      const char *avis = r >= 90 ? "OK" : (r >= 50 ? "--" : "NON");
      snprintf(l, taille, "%-8s%3u%% %s", c.nom, r, avis);
      return true;
    }
  }
}

const uint8_t NB_PAGES = 4 + NB_CULTURES;

void afficher(unsigned long maintenant) {
  char l1[17], l2[17];
  ligneSol(l1, sizeof(l1), maintenant);
  while (!pageInfo(page, l2, sizeof(l2))) page = (page + 1) % NB_PAGES;
  ligne(0, l1);
  ligne(1, l2);
}

// =====================================================================
// Rapports série
// =====================================================================

void rapportSalinite() {
  Serial.println(F("------------------ EAU ---------------------"));
  Serial.print(F("Temperature : "));
  Serial.print(temperature, 1);
  Serial.println(sondeTempOk ? F(" C") : F(" C (sonde absente, valeur par defaut)"));
  Serial.print(F("Tension     : ")); Serial.print(tensionMv, 0); Serial.println(F(" mV"));
  Serial.print(F("CE a 25 C   : ")); Serial.print(ce25, 3); Serial.println(F(" mS/cm (= dS/m)"));
  Serial.print(F("TDS         : ")); Serial.print(tds(ce25), 0); Serial.println(F(" mg/L"));
  Serial.print(F("Salinite    : ")); Serial.print(salinite(ce25), 2); Serial.println(F(" g/L (approx.)"));
  Serial.print(F("Verdict FAO : ")); Serial.println(texteClasse(classe));

  uint8_t favorables = 0;
  Serial.println(F("Rendement attendu par culture :"));
  for (uint8_t i = 0; i < NB_CULTURES; i++) {
    uint8_t r = rendement(CULTURES[i], ce25);
    if (r >= 90) favorables++;
    Serial.print(F("  "));
    Serial.print(CULTURES[i].nom);
    for (uint8_t s = strlen(CULTURES[i].nom); s < 10; s++) Serial.print(' ');
    Serial.print((int)r);
    Serial.println(r >= 90 ? F(" %  favorable") : (r >= 50 ? F(" %  rendement reduit") : F(" %  deconseille")));
  }
  Serial.print(F("Cultures favorables : "));
  Serial.print((int)favorables);
  Serial.print('/');
  Serial.println((int)NB_CULTURES);
}

void rapportSol(unsigned long maintenant) {
  const TypeSol &s = SOLS[typeSol];
  Serial.println(F("------------------ SOL ---------------------"));
  Serial.print(F("Type de sol : ")); Serial.println(s.nom);
  Serial.print(F("Humidite    : "));
  if (solOk) { Serial.print(humidite); Serial.print(F(" %")); }
  else       { Serial.print(F("ERREUR capteur")); }
  Serial.print(F("  (brut ")); Serial.print(brutSol); Serial.println(')');
  Serial.print(F("Seuils      : arroser sous ")); Serial.print((int)s.debut);
  Serial.print(F(" %, arreter a ")); Serial.print((int)seuilFin(typeSol, classe)); Serial.println(F(" %"));
  Serial.print(F("Etat        : ")); Serial.print(texteEtat());
  if (etat == BLOQUE) { Serial.print(F(" - ")); Serial.print(texteMotif(motif)); }
  unsigned long r = resteSecondes(maintenant);
  if (r) { Serial.print(F(" (reste ")); Serial.print(r / 60); Serial.print(F(" min)")); }
  Serial.println();
  unsigned long arrose = arroseJourMs + (etat == ARROSAGE ? maintenant - debutEtat : 0);
  Serial.print(F("Arrose 24 h : ")); Serial.print(arrose / 60000UL);
  Serial.print(F(" / ")); Serial.print((int)MAX_ARROSAGE_JOUR_MIN); Serial.println(F(" min"));
}

// =====================================================================
// Commandes série
// =====================================================================

void aide() {
  Serial.println(F("Commandes :"));
  Serial.println(F("  CAL              etalonner la sonde de salinite (solution 1,413 mS/cm)"));
  Serial.println(F("  RESET            facteur de salinite a 1,000"));
  Serial.println(F("  SEC              capteur de sol plante dans la terre seche du champ"));
  Serial.println(F("  MOUILLE          capteur dans la meme terre gorgee d'eau"));
  Serial.println(F("  SOL DIOR | SOL DECKDIOR | SOL DECK   type de sol"));
  Serial.println(F("  ARROSER / STOP   arrosage manuel / arret (suspend 1 h)"));
  Serial.println(F("  MESURE / ETAT    mesurer la salinite / afficher l'etat"));
}

void etalonner() {
  Serial.println(F("Etalonnage : sonde rincee, plongee dans la solution 1,413 mS/cm..."));
  lireTemperature();
  float mv = lireTensionCeMv();
  float brute = ceBrute(mv);
  if (brute < 0.05) {
    Serial.println(F("Echec : aucun signal. Verifier la sonde et le cablage."));
    return;
  }
  float attendue = ETALON_MS_CM * (1.0 + COEF_TEMP * (temperature - 25.0));
  float k = attendue / brute;
  if (k < 0.5 || k > 1.5) {
    Serial.print(F("Echec : facteur hors limites (")); Serial.print(k, 3);
    Serial.println(F("). Bonne solution ? Sonde propre ?"));
    return;
  }
  enregistrerEtalonnage(k);
  Serial.print(F("Etalonnage enregistre, facteur K = ")); Serial.println(k, 3);
}

void etalonnerSol(bool sec) {
  int brut = mediane(PIN_SOL);
  if (brut < 30 || brut > 1000) {
    Serial.println(F("Echec : capteur de sol absent ou mal branche."));
    return;
  }
  if (sec) solSec = brut; else solMouille = brut;
  enregistrerSol();
  Serial.print(sec ? F("Sol sec enregistre : ") : F("Sol mouille enregistre : "));
  Serial.println(brut);
  if (abs(solSec - solMouille) < 50) {
    Serial.println(F("Attention : sec et mouille trop proches, refaire SEC puis MOUILLE."));
  }
}

void choisirSol(const String &nom) {
  int8_t t = -1;
  if (nom == "DIOR" || nom == "SABLEUX") t = 0;
  else if (nom == "DECKDIOR" || nom == "INTERMEDIAIRE") t = 1;
  else if (nom == "DECK" || nom == "ARGILEUX") t = 2;
  if (t < 0) { aide(); return; }
  typeSol = t;
  enregistrerSol();
  Serial.print(F("Type de sol : ")); Serial.println(SOLS[typeSol].nom);
}

void executer(String c, unsigned long maintenant) {
  c.trim();
  c.toUpperCase();
  if (c.length() == 0) return;
  if (c == "CAL") etalonner();
  else if (c == "RESET") { enregistrerEtalonnage(1.0); Serial.println(F("Facteur K remis a 1,000")); }
  else if (c == "SEC") etalonnerSol(true);
  else if (c == "MOUILLE") etalonnerSol(false);
  else if (c.startsWith("SOL ")) { String n = c.substring(4); n.trim(); choisirSol(n); }
  else if (c == "ARROSER") lancerArrosageManuel(maintenant);
  else if (c == "STOP") arreter(maintenant);
  else if (c == "MESURE") mesurerSalinite();
  else if (c == "ETAT") rapportSol(maintenant);
  else aide();
}

void traiterCommandes(unsigned long maintenant) {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      executer(commande, maintenant);
      commande = "";
    } else if (commande.length() < 24) {
      commande += c;
    }
  }
}

// =====================================================================

void mesurerSalinite() {
  lireTemperature();
  tensionMv = lireTensionCeMv();
  ce25 = ceCompensee(tensionMv, temperature, kValeur);
  classe = classeEau(ce25);
  afficherVoyants();
  if (classe >= 2) bip(classe == 3 ? 2000 : 1000, 150);
  rapportSalinite();
}

void setup() {
  Serial.begin(9600);
  pinMode(PIN_LED_VERT, OUTPUT);
  pinMode(PIN_LED_JAUN, OUTPUT);
  pinMode(PIN_LED_ROUG, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_RELAIS, OUTPUT);
  pinMode(PIN_BOUTON, INPUT_PULLUP);
  vanne(false);

  sondeTemp.begin();
  lcd.init();
  lcd.backlight();
  ligne(0, "Salinite et");
  ligne(1, "arrosage auto");

  chargerReglages();
  Serial.println(F("Salinimetre et arrosage automatique prets."));
  Serial.print(F("Facteur de salinite K = ")); Serial.println(kValeur, 3);
  Serial.print(F("Type de sol : ")); Serial.println(SOLS[typeSol].nom);
  aide();

  mesurerSalinite();
  lireSol();
  unsigned long maintenant = millis();
  derniereSalinite = dernierSol = dernierRapport = debutJour = debutEtat = maintenant;
  rapportSol(maintenant);
}

void loop() {
  unsigned long maintenant = millis();
  traiterCommandes(maintenant);
  lireBouton(maintenant);

  if (maintenant - derniereSalinite >= PERIODE_SALINITE) {
    derniereSalinite = maintenant;
    mesurerSalinite();
    maintenant = millis();
  }

  if (maintenant - dernierSol >= PERIODE_SOL) {
    dernierSol = maintenant;
    lireSol();
    gererArrosage(maintenant);
  }

  if (maintenant - dernierRapport >= PERIODE_RAPPORT) {
    dernierRapport = maintenant;
    rapportSol(maintenant);
  }

  if (maintenant - dernierePage >= PERIODE_ECRAN) {
    dernierePage = maintenant;
    page = (page + 1) % NB_PAGES;
    afficher(maintenant);
  }
}
