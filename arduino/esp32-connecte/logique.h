// Logique d'arrosage du boîtier connecté, sans aucune dépendance matérielle
// (testable sur un ordinateur). Le boîtier continue d'arroser seul si Internet tombe.
#pragma once
#include <math.h>
#include <stdint.h>

namespace agri {

enum Etat : uint8_t { REPOS, ARROSAGE, INFILTRATION, BLOQUE, PAUSE };
enum Motif : uint8_t { AUCUN, EAU_SALEE, CAPTEUR_SOL, QUOTA, SANS_EFFET };

const unsigned long MINUTE = 60000UL;
const unsigned long JOUR = 24UL * 60 * MINUTE;
const unsigned long DUREE_PAUSE = 60 * MINUTE;  // après « arrêter »
const uint8_t CYCLES_SANS_EFFET = 4;             // impulsions…
const int GAIN_MINIMUM = 5;                      // …sans gagner 5 points de réserve = alarme
const int BONUS_LESSIVAGE = 5;                   // eau un peu salée : arroser un peu plus

// Réglages envoyés par le serveur (et gardés en mémoire en cas de coupure d'Internet).
struct Reglages {
  float pf = 11;               // humidité volumique (%) au point de flétrissement
  float cc = 24;               // humidité volumique (%) à la capacité au champ
  uint8_t debut = 50;          // arroser sous cette réserve (%)
  uint8_t fin = 95;            // arrêter à cette réserve (%)
  uint8_t impulsionMin = 5;
  uint8_t pauseMin = 15;
  bool bloquerEauSalee = true; // pas d'arrosage automatique au-dessus de 3 mS/cm
  uint8_t maxJourMin = 60;     // durée maximale de vanne ouverte par 24 h
};

// Réserve en eau : 0 % au point de flétrissement, 100 % à la capacité au champ.
inline int reserve(float humiditeVol, const Reglages &r) {
  return (int)lroundf((humiditeVol - r.pf) / (r.cc - r.pf) * 100.0f);
}

class Arrosage {
 public:
  Reglages r;
  Etat etat = REPOS;
  Motif motif = AUCUN;
  bool manuel = false;
  unsigned long debutEtat = 0;
  unsigned long debutJour = 0;
  unsigned long arroseJourMs = 0;  // impulsion en cours exclue
  uint8_t cycles = 0;
  int reserveDebutCycle = 0;

  bool vanne() const { return etat == ARROSAGE; }

  // eauCe : NAN si la sonde de salinité ne répond pas (on n'en tient alors pas compte).
  int seuilFin(float eauCe) const {
    int f = r.fin;
    if (!isnan(eauCe) && eauCe >= 0.7f && eauCe <= 3.0f) f += BONUS_LESSIVAGE;
    return f > 110 ? 110 : f;
  }

  Motif blocage(bool solOk, float eauCe, unsigned long arroseMs) const {
    if (!solOk) return CAPTEUR_SOL;
    if (r.bloquerEauSalee && !isnan(eauCe) && eauCe > 3.0f) return EAU_SALEE;
    if (arroseMs >= (unsigned long)r.maxJourMin * MINUTE) return QUOTA;
    return AUCUN;
  }

  void arroser(unsigned long t) {
    motif = AUCUN;
    changer(ARROSAGE, t);
    manuel = true;
  }

  void arreter(unsigned long t) {
    motif = AUCUN;
    changer(PAUSE, t);
  }

  // Bouton : acquitte une alarme, sinon arrête un arrosage, sinon arrose une impulsion.
  void bouton(unsigned long t) {
    if (etat == BLOQUE) {
      motif = AUCUN;
      changer(REPOS, t);
    } else if (vanne()) {
      arreter(t);
    } else {
      arroser(t);
    }
  }

  // À appeler régulièrement (toutes les quelques secondes) avec la dernière mesure.
  void maj(unsigned long t, bool solOk, int res, float eauCe) {
    if (t - debutJour >= JOUR) {
      debutJour = t;
      arroseJourMs = 0;
    }
    unsigned long ecoule = t - debutEtat;
    unsigned long enCours = (etat == ARROSAGE) ? ecoule : 0;
    Motif m = blocage(solOk, eauCe, arroseJourMs + enCours);
    int fin = seuilFin(eauCe);

    if (manuel) {  // arrosage manuel : une impulsion, sans regarder les capteurs
      if (ecoule >= r.impulsionMin * MINUTE) changer(REPOS, t);
      return;
    }
    if (etat == PAUSE) {
      if (ecoule >= DUREE_PAUSE) changer(REPOS, t);
      return;
    }
    if (m == CAPTEUR_SOL && etat != BLOQUE) {
      bloquer(m, t);
      return;
    }

    switch (etat) {
      case REPOS:
        if (res < r.debut) {
          if (m != AUCUN) {
            bloquer(m, t);
            break;
          }
          cycles = 0;
          reserveDebutCycle = res;
          changer(ARROSAGE, t);
        }
        break;

      case ARROSAGE:
        if (m != AUCUN) bloquer(m, t);
        else if (res >= fin) changer(REPOS, t);
        else if (ecoule >= r.impulsionMin * MINUTE) {
          cycles++;
          changer(INFILTRATION, t);
        }
        break;

      case INFILTRATION:
        if (res >= fin) changer(REPOS, t);
        else if (ecoule >= r.pauseMin * MINUTE) {
          if (cycles >= CYCLES_SANS_EFFET && res - reserveDebutCycle < GAIN_MINIMUM) bloquer(SANS_EFFET, t);
          else if (m != AUCUN) bloquer(m, t);
          else changer(ARROSAGE, t);
        }
        break;

      case BLOQUE:
        if (motif == SANS_EFFET) break;  // attend le bouton ou le tableau de bord
        // l'obstacle a disparu, ou le sol n'a plus besoin d'eau (pluie)
        if (m == AUCUN || (m != CAPTEUR_SOL && res >= r.debut)) {
          motif = AUCUN;
          changer(REPOS, t);
        }
        break;

      default:
        break;
    }
  }

  const char *texteEtat() const {
    static const char *const NOMS[] = {"repos", "arrosage", "infiltration", "bloque", "pause"};
    return NOMS[etat];
  }

  const char *texteMotif() const {
    static const char *const NOMS[] = {"", "eau trop salee", "capteur de sol muet", "quota du jour atteint", "pas d'effet : reservoir vide ?"};
    return NOMS[motif];
  }

 private:
  void changer(Etat e, unsigned long t) {
    if (etat == ARROSAGE) arroseJourMs += t - debutEtat;
    etat = e;
    debutEtat = t;
    if (e != ARROSAGE) manuel = false;
  }

  void bloquer(Motif m, unsigned long t) {
    if (etat == BLOQUE && motif == m) return;
    motif = m;
    changer(BLOQUE, t);
  }
};

}  // namespace agri
