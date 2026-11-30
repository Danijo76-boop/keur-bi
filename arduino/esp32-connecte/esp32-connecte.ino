/*
 * Boîtier connecté — ESP32
 * ------------------------
 * Mesure l'eau du réservoir (salinité, pH, température) et le sol (humidité,
 * température, salinité, pH, N P K), arrose seul selon les réglages, envoie
 * les mesures au serveur du tableau de bord et applique ses ordres.
 * Sans Internet, l'arrosage continue avec les derniers réglages reçus.
 *
 * Matériel (voir README.md) :
 *   - ESP32 DevKit
 *   - ADS1115 (convertisseur 16 bits, I2C SDA 21 / SCL 22), alimenté en 3,3 V
 *       A0 : capteur de conductivité DFRobot DFR0300 (eau du réservoir)
 *       A1 : capteur de pH DFRobot SEN0161-V2 (eau du réservoir)
 *   - Sonde DS18B20 (température de l'eau)                       -> GPIO 4
 *   - Sonde de sol « 7 en 1 » RS485 Modbus + module MAX485       -> RX 16, TX 17, DE/RE 18
 *   - Module relais 3,3 V ou 5 V (électrovanne ou pompe 12 V)    -> GPIO 26
 *   - Bouton poussoir vers GND                                   -> GPIO 27
 *
 * Bibliothèques (Gestionnaire de bibliothèques) : ArduinoJson (v7), Adafruit ADS1X15,
 * OneWire, DallasTemperature, ModbusMaster (Doc Walker).
 *
 * Moniteur série 115200 bauds : CAL (solution 1,413 mS/cm), PH7, PH4, ETAT, ENVOYER.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <Wire.h>
#include <Adafruit_ADS1X15.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <ModbusMaster.h>
#include <time.h>

#include "config.h"
#include "logique.h"

// ---------- Broches ----------
const int PIN_TEMP_EAU = 4;
const int PIN_RS485_RX = 16;
const int PIN_RS485_TX = 17;
const int PIN_RS485_DE = 18;
const int PIN_RELAIS = 26;
const int PIN_BOUTON = 27;
const int PIN_LED = 2;
const bool RELAIS_ACTIF_BAS = true;

// ---------- Sonde de sol 7 en 1 ----------
// La carte des registres change selon le fabricant : vérifier la notice du vendeur.
// Celle-ci correspond aux modèles les plus courants (humidité, température, CE, pH, N, P, K à partir de 0).
const uint8_t SOL_ADRESSE = 1;
const long SOL_VITESSE = 4800;  // souvent 4800 ou 9600 bauds
const uint16_t SOL_REGISTRE_DEBUT = 0x0000;

// ---------- Rythme ----------
const unsigned long PERIODE_SOL = 10000;      // lecture du sol et décision d'arrosage
const unsigned long PERIODE_EAU = 600000;     // l'eau du réservoir change lentement
const unsigned long PERIODE_ENVOI = 120000;   // envoi au serveur (et réception des ordres)

// ---------- Constantes des capteurs d'eau ----------
const float RES2 = 820.0, ECREF = 200.0, COEF_TEMP = 0.0185, ETALON_EC = 1.413;

Adafruit_ADS1115 ads;
OneWire busOneWire(PIN_TEMP_EAU);
DallasTemperature sondeEau(&busOneWire);
ModbusMaster sondeSol;
Preferences memoire;
agri::Arrosage arrosage;

struct Mesures {
  float eauCe = NAN, eauPh = NAN, eauTemp = NAN;
  float solHum = NAN, solTemp = NAN, solCe = NAN, solPh = NAN, solN = NAN, solP = NAN, solK = NAN;
  bool solOk = false;
} mes;

float kEc = 1.0, ph7mV = 1500.0, ph4mV = 2032.44;
bool adsOk = false;
unsigned long dernierSol = 0, derniereEau = 0, dernierEnvoi = 0;
agri::Etat etatEnvoye = agri::REPOS;
String commande;

// =====================================================================
// Capteurs
// =====================================================================

void rs485Emission() { digitalWrite(PIN_RS485_DE, HIGH); }
void rs485Reception() { digitalWrite(PIN_RS485_DE, LOW); }

float tensionMv(uint8_t canal) {
  if (!adsOk) return NAN;
  float somme = 0;
  for (int i = 0; i < 10; i++) somme += ads.computeVolts(ads.readADC_SingleEnded(canal));
  return somme / 10.0 * 1000.0;
}

void lireEau() {
  sondeEau.requestTemperatures();
  float t = sondeEau.getTempCByIndex(0);
  mes.eauTemp = (t > -10 && t < 60) ? t : NAN;
  float tc = isnan(mes.eauTemp) ? 25.0 : mes.eauTemp;

  float mv = tensionMv(0);
  mes.eauCe = (isnan(mv) || mv < 5) ? NAN : (1000.0 * mv / RES2 / ECREF) * kEc / (1.0 + COEF_TEMP * (tc - 25.0));

  mv = tensionMv(1);
  mes.eauPh = (isnan(mv) || mv < 100) ? NAN : 7.0 + (ph7mV - mv) * 3.0 / (ph4mV - ph7mV);
}

void lireSol() {
  uint8_t r = sondeSol.readHoldingRegisters(SOL_REGISTRE_DEBUT, 7);
  mes.solOk = (r == sondeSol.ku8MBSuccess);
  if (!mes.solOk) {
    mes.solHum = mes.solTemp = mes.solCe = mes.solPh = mes.solN = mes.solP = mes.solK = NAN;
    return;
  }
  mes.solHum = sondeSol.getResponseBuffer(0) / 10.0;
  mes.solTemp = (int16_t)sondeSol.getResponseBuffer(1) / 10.0;
  mes.solCe = sondeSol.getResponseBuffer(2);
  mes.solPh = sondeSol.getResponseBuffer(3) / 10.0;
  mes.solN = sondeSol.getResponseBuffer(4);
  mes.solP = sondeSol.getResponseBuffer(5);
  mes.solK = sondeSol.getResponseBuffer(6);
  if (mes.solHum <= 0 || mes.solHum > 100) mes.solOk = false;  // sonde sortie de terre
}

void vanne(bool ouverte) {
  digitalWrite(PIN_RELAIS, (ouverte != RELAIS_ACTIF_BAS) ? HIGH : LOW);
}

// =====================================================================
// Mémoire (réglages et étalonnages conservés après coupure)
// =====================================================================

void chargerMemoire() {
  memoire.begin("agri", true);
  kEc = memoire.getFloat("kEc", 1.0);
  ph7mV = memoire.getFloat("ph7", 1500.0);
  ph4mV = memoire.getFloat("ph4", 2032.44);
  agri::Reglages &r = arrosage.r;
  r.pf = memoire.getFloat("pf", r.pf);
  r.cc = memoire.getFloat("cc", r.cc);
  r.debut = memoire.getUChar("debut", r.debut);
  r.fin = memoire.getUChar("fin", r.fin);
  r.impulsionMin = memoire.getUChar("impulsion", r.impulsionMin);
  r.pauseMin = memoire.getUChar("pause", r.pauseMin);
  r.bloquerEauSalee = memoire.getBool("bloquer", r.bloquerEauSalee);
  memoire.end();
}

void enregistrerReglages() {
  const agri::Reglages &r = arrosage.r;
  memoire.begin("agri", false);
  memoire.putFloat("pf", r.pf);
  memoire.putFloat("cc", r.cc);
  memoire.putUChar("debut", r.debut);
  memoire.putUChar("fin", r.fin);
  memoire.putUChar("impulsion", r.impulsionMin);
  memoire.putUChar("pause", r.pauseMin);
  memoire.putBool("bloquer", r.bloquerEauSalee);
  memoire.end();
}

void enregistrerFloat(const char *cle, float v) {
  memoire.begin("agri", false);
  memoire.putFloat(cle, v);
  memoire.end();
}

// =====================================================================
// Réseau
// =====================================================================

void connecterWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_MDP);
  unsigned long debut = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - debut < 15000) delay(250);
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print(F("WiFi connecte, adresse "));
    Serial.println(WiFi.localIP());
    configTime(0, 0, "pool.ntp.org", "time.google.com");  // Sénégal : UTC+0
  } else {
    Serial.println(F("WiFi indisponible : l'arrosage continue en local."));
  }
}

void ajouter(JsonDocument &doc, const char *cle, float v, int decimales) {
  if (!isnan(v)) doc[cle] = serialized(String(v, decimales));
}

void appliquerReponse(const String &corps) {
  JsonDocument rep;
  if (deserializeJson(rep, corps)) return;

  JsonObject r = rep["reglages"];
  if (!r.isNull()) {
    agri::Reglages &R = arrosage.r;
    R.pf = r["pf"] | R.pf;
    R.cc = r["cc"] | R.cc;
    R.debut = r["debut"] | R.debut;
    R.fin = r["fin"] | R.fin;
    R.impulsionMin = r["impulsion_min"] | R.impulsionMin;
    R.pauseMin = r["pause_min"] | R.pauseMin;
    R.bloquerEauSalee = r["bloquer_eau_salee"] | R.bloquerEauSalee;
    enregistrerReglages();
  }
  for (JsonVariant o : rep["ordres"].as<JsonArray>()) {
    const char *action = o.as<const char *>();
    if (!action) continue;
    if (strcmp(action, "arroser") == 0) arrosage.arroser(millis());
    if (strcmp(action, "stop") == 0) arrosage.arreter(millis());
    Serial.print(F("Ordre recu : "));
    Serial.println(action);
  }
}

bool envoyer() {
  etatEnvoye = arrosage.etat;  // même en cas d'échec : ne pas réessayer en boucle
  connecterWifi();
  if (WiFi.status() != WL_CONNECTED) return false;

  JsonDocument doc;
  time_t maintenant = time(nullptr);
  if (maintenant > 1700000000) doc["t"] = (double)maintenant * 1000.0;  // heure NTP, sinon celle du serveur
  ajouter(doc, "eau_ce", mes.eauCe, 2);
  ajouter(doc, "eau_ph", mes.eauPh, 1);
  ajouter(doc, "eau_temp", mes.eauTemp, 1);
  if (mes.solOk) {
    ajouter(doc, "sol_humidite", mes.solHum, 1);
    ajouter(doc, "sol_temp", mes.solTemp, 1);
    ajouter(doc, "sol_ce", mes.solCe, 0);
    ajouter(doc, "sol_ph", mes.solPh, 1);
    ajouter(doc, "sol_n", mes.solN, 0);
    ajouter(doc, "sol_p", mes.solP, 0);
    ajouter(doc, "sol_k", mes.solK, 0);
  }
  doc["vanne"] = arrosage.vanne();
  doc["etat"] = arrosage.texteEtat();
  if (arrosage.etat == agri::BLOQUE) doc["motif"] = arrosage.texteMotif();
  String corps;
  serializeJson(doc, corps);

  String url = String(SERVEUR_URL) + "/api/mesures";
  HTTPClient http;
  WiFiClientSecure clientTls;
  WiFiClient client;
  bool ok;
  if (url.startsWith("https")) {
    if (strlen(CERTIFICAT_RACINE) == 0) {
      Serial.println(F("https sans CERTIFICAT_RACINE dans config.h : envoi refuse."));
      return false;
    }
    clientTls.setCACert(CERTIFICAT_RACINE);
    ok = http.begin(clientTls, url);
  } else {
    ok = http.begin(client, url);
  }
  if (!ok) return false;
  http.setTimeout(10000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + CLE_BOITIER);
  int code = http.POST(corps);
  if (code == 200) appliquerReponse(http.getString());
  else {
    Serial.print(F("Envoi echoue, code "));
    Serial.println(code);
  }
  http.end();
  return code == 200;
}

// =====================================================================
// Commandes série
// =====================================================================

void etat() {
  Serial.printf("Eau : %.2f mS/cm, pH %.1f, %.1f C\n", mes.eauCe, mes.eauPh, mes.eauTemp);
  if (mes.solOk) {
    Serial.printf("Sol : %.1f %%vol (reserve %d %%), %.1f C, %.0f uS/cm, pH %.1f, N %.0f P %.0f K %.0f mg/kg\n", mes.solHum,
                  agri::reserve(mes.solHum, arrosage.r), mes.solTemp, mes.solCe, mes.solPh, mes.solN, mes.solP, mes.solK);
  } else {
    Serial.println(F("Sol : pas de reponse de la sonde (cablage A/B, vitesse, adresse ?)"));
  }
  Serial.printf("Arrosage : %s %s, seuils %d-%d %%\n", arrosage.texteEtat(), arrosage.texteMotif(), arrosage.r.debut, arrosage.r.fin);
}

void executer(String c) {
  c.trim();
  c.toUpperCase();
  if (c == "CAL") {
    float t = isnan(mes.eauTemp) ? 25.0 : mes.eauTemp;
    float brute = 1000.0 * tensionMv(0) / RES2 / ECREF;
    float k = ETALON_EC * (1.0 + COEF_TEMP * (t - 25.0)) / brute;
    if (!(k > 0.5 && k < 1.5)) return (void)Serial.println(F("Echec : facteur hors limites. Bonne solution ?"));
    kEc = k;
    enregistrerFloat("kEc", k);
    Serial.printf("Facteur de conductivite enregistre : %.3f\n", k);
  } else if (c == "PH7" || c == "PH4") {
    float mv = tensionMv(1);
    if (isnan(mv)) return (void)Serial.println(F("Echec : pas de signal pH."));
    if (c == "PH7") ph7mV = mv; else ph4mV = mv;
    enregistrerFloat(c == "PH7" ? "ph7" : "ph4", mv);
    Serial.printf("Tension enregistree pour %s : %.1f mV\n", c.c_str(), mv);
  } else if (c == "ENVOYER") {
    Serial.println(envoyer() ? F("Envoye.") : F("Echec de l'envoi."));
  } else {
    etat();
  }
}

// =====================================================================

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELAIS, OUTPUT);
  vanne(false);
  pinMode(PIN_BOUTON, INPUT_PULLUP);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_RS485_DE, OUTPUT);
  rs485Reception();

  Wire.begin(21, 22);
  adsOk = ads.begin();
  if (adsOk) ads.setGain(GAIN_ONE);  // ±4,096 V
  else Serial.println(F("ADS1115 absent : salinite et pH de l'eau indisponibles."));
  sondeEau.begin();
  Serial2.begin(SOL_VITESSE, SERIAL_8N1, PIN_RS485_RX, PIN_RS485_TX);
  sondeSol.begin(SOL_ADRESSE, Serial2);
  sondeSol.preTransmission(rs485Emission);
  sondeSol.postTransmission(rs485Reception);

  chargerMemoire();
  arrosage.debutJour = arrosage.debutEtat = millis();
  lireEau();
  lireSol();
  connecterWifi();
  envoyer();
  dernierSol = derniereEau = dernierEnvoi = millis();
  etat();
}

void loop() {
  unsigned long t = millis();

  while (Serial.available()) {
    char ch = Serial.read();
    if (ch == '\n' || ch == '\r') {
      if (commande.length()) executer(commande);
      commande = "";
    } else if (commande.length() < 20) {
      commande += ch;
    }
  }

  static bool boutonAvant = HIGH;
  static unsigned long boutonT = 0;
  bool b = digitalRead(PIN_BOUTON);
  if (b != boutonAvant && t - boutonT > 50) {
    boutonT = t;
    boutonAvant = b;
    if (b == LOW) arrosage.bouton(t);
  }

  if (t - derniereEau >= PERIODE_EAU) {
    derniereEau = t;
    lireEau();
  }
  if (t - dernierSol >= PERIODE_SOL) {
    dernierSol = t;
    lireSol();
    int res = mes.solOk ? agri::reserve(mes.solHum, arrosage.r) : 0;
    arrosage.maj(t, mes.solOk, res, mes.eauCe);
  }
  vanne(arrosage.vanne());
  digitalWrite(PIN_LED, arrosage.vanne() ? ((t / 500) % 2) : (WiFi.status() == WL_CONNECTED));

  // Envoi régulier, et tout de suite quand l'arrosage change d'état.
  if (t - dernierEnvoi >= PERIODE_ENVOI || arrosage.etat != etatEnvoye) {
    dernierEnvoi = t;
    envoyer();
  }
}
