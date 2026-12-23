export const CLE_THEME = "keurbi_theme";

// Exécuté dans <head> avant le premier affichage, pour éviter un éclair de page claire en mode nuit.
// Le site est clair par défaut (charte « clair & corail ») ; seul un choix « nuit » enregistré l'assombrit.
export const SCRIPT_THEME = `(function(){try{if(localStorage.getItem("${CLE_THEME}")==="dark")document.documentElement.classList.add("dark")}catch(e){}})()`;
