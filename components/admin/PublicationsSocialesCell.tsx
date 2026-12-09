"use client";

import { useRelancerPublication } from "@/lib/api/hooks/use-produits";
import type { PublicationSociale, Reseau } from "@/lib/api/types";

const RESEAUX: { reseau: Reseau; label: string }[] = [
  { reseau: "facebook", label: "Facebook" },
  { reseau: "instagram", label: "Instagram" },
];

const BADGE = "rounded-full px-2.5 py-1 text-xs font-semibold";

interface PublicationsSocialesCellProps {
  produitId: number;
  publications?: PublicationSociale[];
}

/** État de la publication d'un produit sur Facebook et Instagram, avec relance en cas d'échec. */
export default function PublicationsSocialesCell({
  produitId,
  publications = [],
}: PublicationsSocialesCellProps) {
  const { mutate: relancer, isPending } = useRelancerPublication();

  return (
    <ul className="flex flex-col gap-1.5">
      {RESEAUX.map(({ reseau, label }) => {
        const publication = publications.find((p) => p.reseau === reseau);
        return (
          <li key={reseau} className="flex items-center gap-2">
            <span className="w-16 text-xs text-graphite">{label}</span>
            {publication ? (
              <Statut
                publication={publication}
                disabled={isPending}
                onRetry={() => relancer({ id: produitId, reseau })}
              />
            ) : (
              <span className="text-graphite">—</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Statut({
  publication,
  disabled,
  onRetry,
}: {
  publication: PublicationSociale;
  disabled: boolean;
  onRetry: () => void;
}) {
  switch (publication.statut) {
    case "publie":
      // Le post peut être en ligne sans permalien récupéré (postUrl null) : texte simple.
      return publication.postUrl ? (
        <a
          href={publication.postUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${BADGE} bg-green-100 text-green-800 hover:bg-green-200`}
        >
          Publié
        </a>
      ) : (
        <span className={`${BADGE} bg-green-100 text-green-800`}>Publié</span>
      );
    case "en_cours":
      return <span className={`${BADGE} bg-amber-100 text-amber-800`}>En cours</span>;
    case "echec":
      return (
        <span className="flex items-center gap-2">
          <span
            title={publication.erreur ?? undefined}
            className={`${BADGE} bg-red-100 text-red-700`}
          >
            Échec
          </span>
          <button
            type="button"
            onClick={onRetry}
            disabled={disabled}
            className="rounded-lg bg-surface-subtle px-3 py-1 text-xs font-medium text-graphite transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Réessayer
          </button>
        </span>
      );
  }
}
