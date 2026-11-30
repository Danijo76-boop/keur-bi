-- CreateEnum
CREATE TYPE "ObjetPaiement" AS ENUM ('boost', 'publication', 'abonnement');

-- CreateEnum
CREATE TYPE "StatutPaiementEnLigne" AS ENUM ('en_attente', 'paye', 'echoue', 'expire');

-- AlterTable
ALTER TABLE "Bien" ADD COLUMN     "enAttentePaiement" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Utilisateur" ADD COLUMN     "planJusquau" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PaiementEnLigne" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "objet" "ObjetPaiement" NOT NULL,
    "bienId" TEXT,
    "plan" "Plan",
    "jours" INTEGER,
    "montant" INTEGER NOT NULL,
    "statut" "StatutPaiementEnLigne" NOT NULL DEFAULT 'en_attente',
    "waveSessionId" TEXT,
    "waveLien" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payeLe" TIMESTAMP(3),

    CONSTRAINT "PaiementEnLigne_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaiementEnLigne_waveSessionId_key" ON "PaiementEnLigne"("waveSessionId");

-- CreateIndex
CREATE INDEX "PaiementEnLigne_utilisateurId_idx" ON "PaiementEnLigne"("utilisateurId");

-- CreateIndex
CREATE INDEX "PaiementEnLigne_statut_idx" ON "PaiementEnLigne"("statut");

-- AddForeignKey
ALTER TABLE "PaiementEnLigne" ADD CONSTRAINT "PaiementEnLigne_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaiementEnLigne" ADD CONSTRAINT "PaiementEnLigne_bienId_fkey" FOREIGN KEY ("bienId") REFERENCES "Bien"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Sécurité par ligne : chacun ne voit que ses propres paiements ; le serveur (propriétaire des tables) voit tout.
ALTER TABLE "PaiementEnLigne" ENABLE ROW LEVEL SECURITY;
CREATE POLICY proprietaire ON "PaiementEnLigne" FOR ALL USING ("utilisateurId" = app_utilisateur_id()) WITH CHECK ("utilisateurId" = app_utilisateur_id());
