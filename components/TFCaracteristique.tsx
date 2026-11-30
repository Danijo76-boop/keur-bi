"use client";
import { Bien } from "@/lib/mock-data";
import { LABELS_TF, useVerificationTF } from "@/lib/tf";
import { useParametres } from "@/lib/parametres";
import { IconeTF } from "@/components/Statut";

export default function TFCaracteristique({ bien }: { bien: Bien }) {
  const { statut } = useVerificationTF(bien);
  // Sans circuit de vérification officiel, on indique seulement que le titre est déclaré par le vendeur.
  if (!useParametres().flags.badgeTF) return <>{bien.tf.numero ? "Déclaré par le vendeur, à vérifier avec votre notaire" : "Non communiqué"}</>;
  return (
    <>
      <IconeTF statut={statut} /> {LABELS_TF[statut]}
    </>
  );
}
