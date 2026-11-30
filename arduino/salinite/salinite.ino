/*
 * Salinimètre agricole — Arduino Uno
 * ----------------------------------
 * Mesure la conductivité électrique (CE) de l'eau, la corrige à 25 °C,
 * en déduit la salinité et indique si l'eau convient à l'irrigation
 * (classes FAO) et quel rendement attendre pour plusieurs cultures.
 *
 * Matériel (voir README.md pour le câblage) :
 *   - Capteur de conductivité analogique DFRobot DFR0300 (sonde K=1, 0–20 mS/cm) -> A0
 *   - Sonde de température étanche DS18B20 (+ résistance 4,7 kΩ)             -> D2
 *   - Écran LCD 16x2 I2C (adresse 0x27 ou 0x3F)                              -> SDA/SCL
 *   - LED verte D5, LED jaune D6, LED rouge D7, buzzer D8
 *
 * Bibliothèques (Gestionnaire de bibliothèques de l'IDE Arduino) :
 *   - OneWire, DallasTemperature, LiquidCrystal I2C (Frank de Brabander)
 *
 * Commandes sur le moniteur série (9600 bauds, fin de ligne « Nouvelle ligne ») :
 *   CAL    étalonne la sonde plongée dans la solution étalon 1,413 mS/cm
 *   RESET  revient au facteur d'étalonnage par défaut (1,0)
 *   AIDE   affiche ces commandes
 */

#include <EEPROM.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// ---------- Broches ----------
const uint8_t PIN_CE       = A0;
const uint8_t PIN_TEMP     = 2;
const uint8_t PIN_LED_VERT = 5;
const uint8_t PIN_LED_JAUN = 6;
const uint8_t PIN_LED_ROUG = 7;
const uint8_t PIN_BUZZER   = 8;

// ---------- Réglages ----------
const uint8_t  ADRESSE_LCD      = 0x27;   // essayer 0x3F si l'écran reste vide
const float    TENSION_REF_MV   = 5000.0; // tension de référence de l'ADC (mV)
const float    RES2             = 820.0;  // constantes de la carte DFR0300
const float    ECREF            = 200.0;
const float    COEF_TEMP        = 0.0185; // compensation : 1,85 % par °C
const float    ETALON_MS_CM     = 1.413;  // solution étalon fournie avec la sonde
const float    TEMP_DEFAUT      = 25.0;   // si la sonde DS18B20 est absente
const uint16_t PERIODE_MESURE   = 2000;   // ms entre deux mesures
const uint16_t PERIODE_ECRAN    = 2500;   // ms entre deux pages de l'écran
const uint8_t  NB_ECHANTILLONS  = 31;     // lectures par mesure (médiane)

// ---------- Seuils FAO pour l'eau d'irrigation (CE en mS/cm = dS/m) ----------
const float SEUIL_AUCUNE_RESTRICTION = 0.7;
const float SEUIL_RESTRICTION_FORTE  = 3.0;
const float SEUIL_EAU_SALEE          = 10.0; // eau saumâtre / marine, inutilisable

// ---------- Tolérance des cultures ----------
// CE de l'eau d'irrigation (mS/cm) donnant 100 % et 50 % du rendement
// (FAO, Ayers & Westcot 1985, « Water quality for agriculture », tableau 4).
struct Culture {
  const char *nom;   // 8 caractères max pour l'écran
  float ce100;
  float ce50;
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
const int   ADR_KVALEUR = 0;
const int   ADR_SIGNE   = 4;
const uint8_t SIGNE_OK  = 0xA5;

// ---------- Objets ----------
OneWire           busOneWire(PIN_TEMP);
DallasTemperature sondeTemp(&busOneWire);
LiquidCrystal_I2C lcd(ADRESSE_LCD, 16, 2);

// ---------- État ----------
float kValeur      = 1.0;
float tensionMv    = 0;
float temperature  = TEMP_DEFAUT;
bool  sondeTempOk  = false;
float ce25         = 0;   // CE corrigée à 25 °C (mS/cm)
uint8_t classe     = 0;   // 0 bonne, 1 modérée, 2 forte, 3 eau salée
unsigned long derniereMesure = 0;
unsigned long dernierePage   = 0;
uint8_t page = 0;
String commande;

// =====================================================================
// Calculs (sans dépendance matérielle)
// =====================================================================

// Conductivité brute (mS/cm) à partir de la tension de la carte DFR0300.
float ceBrute(float mv) {
  return 1000.0 * mv / RES2 / ECREF;
}

// Conductivité ramenée à 25 °C.
float ceCompensee(float mv, float tempC, float k) {
  float ce = ceBrute(mv) * k;
  return ce / (1.0 + COEF_TEMP * (tempC - 25.0));
}

// Classe FAO de l'eau d'irrigation.
uint8_t classeEau(float ce) {
  if (ce < SEUIL_AUCUNE_RESTRICTION) return 0;
  if (ce <= SEUIL_RESTRICTION_FORTE) return 1;
  if (ce < SEUIL_EAU_SALEE)          return 2;
  return 3;
}

// Rendement estimé (%) : 100 % jusqu'au seuil, puis baisse linéaire
// (modèle de Maas-Hoffman), 50 % à ce50, jamais négatif.
uint8_t rendement(const Culture &c, float ce) {
  if (ce <= c.ce100) return 100;
  float r = 100.0 - 50.0 * (ce - c.ce100) / (c.ce50 - c.ce100);
  if (r < 0) r = 0;
  return (uint8_t)(r + 0.5);
}

// Matières dissoutes totales (mg/L) et salinité approximative (g/L).
float tds(float ce)       { return ce * 640.0; }
float salinite(float ce)  { return ce * 0.64; }

// =====================================================================
// Matériel
// =====================================================================

float lireTensionMv() {
  int v[NB_ECHANTILLONS];
  for (uint8_t i = 0; i < NB_ECHANTILLONS; i++) {
    v[i] = analogRead(PIN_CE);
    delay(10);
  }
  // tri par insertion puis médiane : élimine les parasites
  for (uint8_t i = 1; i < NB_ECHANTILLONS; i++) {
    int x = v[i];
    int8_t j = i - 1;
    while (j >= 0 && v[j] > x) { v[j + 1] = v[j]; j--; }
    v[j + 1] = x;
  }
  return v[NB_ECHANTILLONS / 2] * TENSION_REF_MV / 1024.0;
}

void lireTemperature() {
  sondeTemp.requestTemperatures();
  float t = sondeTemp.getTempCByIndex(0);
  sondeTempOk = (t != DEVICE_DISCONNECTED_C && t > -10 && t < 60);
  temperature = sondeTempOk ? t : TEMP_DEFAUT;
}

void chargerEtalonnage() {
  float k;
  EEPROM.get(ADR_KVALEUR, k);
  if (EEPROM.read(ADR_SIGNE) == SIGNE_OK && k > 0.5 && k < 1.5) {
    kValeur = k;
  } else {
    kValeur = 1.0;
  }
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
  if (classe >= 2) {
    tone(PIN_BUZZER, classe == 3 ? 2000 : 1000, 150);
  }
}

const char *texteClasse(uint8_t c) {
  switch (c) {
    case 0:  return "Eau bonne";
    case 1:  return "Restr. moderee";
    case 2:  return "Restr. forte";
    default: return "Eau salee !";
  }
}

// =====================================================================
// Affichage
// =====================================================================

void ligne(uint8_t n, const char *texte) {
  lcd.setCursor(0, n);
  uint8_t i = 0;
  for (; texte[i] && i < 16; i++) lcd.print(texte[i]);
  for (; i < 16; i++) lcd.print(' ');
}

// Page 0 : mesure et verdict ; pages 1..NB_CULTURES : une culture par page.
void afficherPage() {
  char l1[17], l2[17], nombre[8];

  dtostrf(ce25, 4, 2, nombre);
  char t[6];
  dtostrf(temperature, 3, 0, t);
  snprintf(l1, sizeof(l1), "CE%smS %sC%s", nombre, t, sondeTempOk ? "" : "?");

  if (page == 0) {
    snprintf(l2, sizeof(l2), "%s", texteClasse(classe));
  } else {
    const Culture &c = CULTURES[page - 1];
    uint8_t r = rendement(c, ce25);
    const char *avis = r >= 90 ? "OK" : (r >= 50 ? "--" : "NON");
    snprintf(l2, sizeof(l2), "%-8s%3u%% %s", c.nom, r, avis);
  }
  ligne(0, l1);
  ligne(1, l2);
}

void rapportSerie() {
  Serial.println(F("--------------------------------------------"));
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

// =====================================================================
// Commandes série
// =====================================================================

void aide() {
  Serial.println(F("Commandes : CAL (etalonner dans la solution 1,413 mS/cm), RESET, AIDE"));
}

void etalonner() {
  Serial.println(F("Etalonnage : sonde rincee, plongee dans la solution 1,413 mS/cm..."));
  lireTemperature();
  float mv = lireTensionMv();
  float brute = ceBrute(mv);
  if (brute < 0.05) {
    Serial.println(F("Echec : aucun signal. Verifier la sonde et le cablage."));
    return;
  }
  // valeur attendue à la température de la solution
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

void traiterCommandes() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      commande.trim();
      commande.toUpperCase();
      if (commande == "CAL") etalonner();
      else if (commande == "RESET") { enregistrerEtalonnage(1.0); Serial.println(F("Facteur K remis a 1,000")); }
      else if (commande.length() > 0) aide();
      commande = "";
    } else if (commande.length() < 16) {
      commande += c;
    }
  }
}

// =====================================================================

void mesurer() {
  lireTemperature();
  tensionMv = lireTensionMv();
  ce25 = ceCompensee(tensionMv, temperature, kValeur);
  classe = classeEau(ce25);
  afficherVoyants();
  rapportSerie();
}

void setup() {
  Serial.begin(9600);
  pinMode(PIN_LED_VERT, OUTPUT);
  pinMode(PIN_LED_JAUN, OUTPUT);
  pinMode(PIN_LED_ROUG, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

  sondeTemp.begin();
  lcd.init();
  lcd.backlight();
  ligne(0, "Salinimetre");
  ligne(1, "agricole");

  chargerEtalonnage();
  Serial.println(F("Salinimetre agricole pret."));
  Serial.print(F("Facteur d'etalonnage K = ")); Serial.println(kValeur, 3);
  aide();
  delay(1500);
  mesurer();
  derniereMesure = millis();
}

void loop() {
  traiterCommandes();

  unsigned long maintenant = millis();
  if (maintenant - derniereMesure >= PERIODE_MESURE) {
    derniereMesure = maintenant;
    mesurer();
  }

  if (maintenant - dernierePage >= PERIODE_ECRAN) {
    dernierePage = maintenant;
    afficherPage();
    page = (page + 1) % (NB_CULTURES + 1);
  }
}
