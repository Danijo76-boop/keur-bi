// Copier ce fichier en « config.h » (dans le même dossier) et le remplir.
// config.h n'est pas enregistré dans git : il contient des secrets.
#pragma once

// Réseau WiFi du champ (ou partage de connexion d'un téléphone, ou routeur 4G)
#define WIFI_SSID "nom-du-reseau"
#define WIFI_MDP "mot-de-passe"

// Adresse du serveur du tableau de bord, sans « / » final.
// En test sur un ordinateur du même réseau : http://<adresse IP de l'ordinateur>:3000
#define SERVEUR_URL "http://192.168.1.10:3000"

// Clé du boîtier, affichée par le serveur au premier lancement (ou par « node serveur.mjs ajouter »)
#define CLE_BOITIER "coller-la-cle-ici"

// Pour un serveur en https : certificat racine de l'autorité qui a signé le certificat du serveur
// (par exemple ISRG Root X1 pour Let's Encrypt), au format PEM. Laisser vide en http.
#define CERTIFICAT_RACINE ""
