-- AlterTable : dernière activité de chaque session, pour la déconnexion après inactivité.
ALTER TABLE "Session" ADD COLUMN "derniereActivite" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
