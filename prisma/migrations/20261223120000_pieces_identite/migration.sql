-- Pièces d'identité : fichiers privés, servis seulement à leur auteur et à l'équipe de vérification.
ALTER TABLE "Fichier" ADD COLUMN "prive" BOOLEAN NOT NULL DEFAULT false;
