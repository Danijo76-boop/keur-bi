/* ── Déconnexion après une période d'inactivité ──
   Partagé par le navigateur et le serveur. Le délai se règle dans Administration → Paramètres → Sécurité des connexions.
   - Le navigateur suit l'activité réelle (souris, clavier, toucher, défilement), prévient une minute avant
     et ferme la session à l'échéance.
   - Le serveur est la vraie barrière : une session restée sans requête au-delà du délai (plus une petite marge,
     le navigateur ne signalant l'activité que toutes les deux minutes) est supprimée et ne donne plus accès à rien. */

export const DELAI_MIN_MINUTES = 5;
export const DELAI_MAX_MINUTES = 1440; // 24 heures
export const AVERTISSEMENT_SECONDES = 60;
// Le navigateur signale l'activité au serveur au plus toutes les deux minutes ; la marge du serveur la couvre largement.
export const SIGNAL_ACTIVITE_MS = 2 * 60_000;
export const MARGE_SERVEUR_MINUTES = 5;

// Délai effectif en minutes ; 0 = jamais de déconnexion automatique.
export function delaiInactivite(minutes: number | undefined): number {
  if (!minutes || !Number.isFinite(minutes) || minutes <= 0) return 0;
  return Math.min(Math.max(Math.round(minutes), DELAI_MIN_MINUTES), DELAI_MAX_MINUTES);
}

// Vrai si le serveur doit fermer la session : aucune requête depuis plus que le délai et la marge.
export function sessionInactive(derniereActivite: Date, maintenant: Date, minutes: number | undefined): boolean {
  const d = delaiInactivite(minutes);
  return d > 0 && maintenant.getTime() - derniereActivite.getTime() > (d + MARGE_SERVEUR_MINUTES) * 60_000;
}
