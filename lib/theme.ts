export const CLE_THEME = "keurbi_theme";

// Exécuté dans <head> avant le premier affichage, pour éviter un éclair de page claire en mode nuit.
// Le site est sombre par défaut (charte « nuit & orange ») ; seul un choix « jour » enregistré l'éclaircit.
export const SCRIPT_THEME = `(function(){var d=document.documentElement;try{if(localStorage.getItem("${CLE_THEME}")!=="light")d.classList.add("dark")}catch(e){d.classList.add("dark")}})()`;
