-- Incidents déclarés par les clients et visiteurs.
CREATE TYPE "StatutIncident" AS ENUM ('nouveau', 'en_cours', 'resolu');

CREATE TABLE "Incident" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "page" TEXT,
    "appareil" TEXT,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "utilisateurId" TEXT,
    "statut" "StatutIncident" NOT NULL DEFAULT 'nouveau',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "traiteLe" TIMESTAMP(3),
    CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Incident_reference_key" ON "Incident"("reference");
CREATE INDEX "Incident_statut_creeLe_idx" ON "Incident"("statut", "creeLe");
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;
