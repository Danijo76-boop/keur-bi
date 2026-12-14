"use client";
import { useLangue } from "@/lib/i18n/client";
import { Bien } from "@/lib/mock-data";
import { LABELS_TF, useVerificationTF } from "@/lib/tf";
import { useParametres } from "@/lib/parametres";
import { IconeTF } from "@/components/Statut";

export default function TFCaracteristique({ bien }: { bien: Bien }) {
  const { t } = useLangue();
  const { statut } = useVerificationTF(bien);
  // Sans circuit de vérification officiel, on indique seulement que le titre est déclaré par le vendeur.
  if (!useParametres().flags.badgeTF) return <>{bien.tf.numero ? t("Déclaré par le vendeur, à vérifier avec votre notaire") : t("Non communiqué")}</>;
  return (
    <>
      <IconeTF statut={statut} /> {t(LABELS_TF[statut])}
    </>
  );
}
