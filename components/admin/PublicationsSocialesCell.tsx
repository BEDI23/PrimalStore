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
        const erreur = publication?.statut === "echec" ? publication.erreur : null;
        const erreurId = `publication-erreur-${produitId}-${reseau}`;
        return (
          <li key={reseau} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="w-16 text-xs text-graphite">{label}</span>
              {publication ? (
                <Statut
                  publication={publication}
                  label={label}
                  erreurId={erreur ? erreurId : undefined}
                  disabled={isPending}
                  onRetry={() => relancer({ id: produitId, reseau })}
                />
              ) : (
                <span className="text-graphite">—</span>
              )}
            </div>
            {erreur ? (
              // Sous le statut (indentation = libellé du réseau + espacement) ; le texte complet
              // reste disponible au survol quand il est tronqué à 3 lignes.
              <p
                id={erreurId}
                title={erreur}
                className="ml-[4.5rem] line-clamp-3 max-w-56 break-words text-xs text-red-700"
              >
                {erreur}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function Statut({
  publication,
  label,
  erreurId,
  disabled,
  onRetry,
}: {
  publication: PublicationSociale;
  label: string;
  erreurId?: string;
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
          aria-label={`Publié sur ${label} (s'ouvre dans un nouvel onglet)`}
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
          <span className={`${BADGE} bg-red-100 text-red-700`}>Échec</span>
          <button
            type="button"
            onClick={onRetry}
            disabled={disabled}
            aria-label={`Réessayer la publication ${label}`}
            aria-describedby={erreurId}
            className="min-h-9 rounded-lg bg-surface-subtle px-3 py-1.5 text-xs font-medium text-graphite transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Réessayer
          </button>
        </span>
      );
  }
}
