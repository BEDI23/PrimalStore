import type { Metadata } from "next";
import type { Produit } from "@/lib/api/types";
import { hasRealImage } from "@/lib/images";

const DESCRIPTION_MAX = 200;

// Description de l'aperçu : la courte si elle existe, sinon la longue tronquée.
function descriptionApercu(produit: Produit): string | undefined {
  const courte = produit.descriptionCourte?.trim();
  if (courte) return courte;
  const longue = produit.descriptionLongue?.trim();
  if (!longue) return undefined;
  return longue.length > DESCRIPTION_MAX
    ? `${longue.slice(0, DESCRIPTION_MAX - 1).trimEnd()}…`
    : longue;
}

/**
 * Métadonnées SEO / Open Graph d'une fiche produit (aperçu WhatsApp, Facebook,
 * Instagram…). Les URLs sont relatives : `metadataBase` (app/layout.tsx) les
 * résout en absolu. Sans vraie image, aucune image n'est déclarée plutôt qu'un
 * visuel factice.
 */
export function buildProduitMetadata(
  produit: Produit,
  siteName: string,
): Metadata {
  const url = `/produits/${produit.id}`;
  const description = descriptionApercu(produit);
  const prix = produit.promotion?.prixPromo ?? produit.prix;
  const image = hasRealImage(produit.imageUrl) ? produit.imageUrl : null;

  return {
    title: `${produit.nom} — ${siteName}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName,
      locale: "fr_FR",
      url,
      title: produit.nom,
      description,
      ...(image && { images: [{ url: image, alt: produit.nom }] }),
    },
    twitter: {
      card: "summary_large_image",
      title: produit.nom,
      description,
      ...(image && { images: [image] }),
    },
    other: {
      "product:price:amount": String(prix),
      "product:price:currency": "XOF",
    },
  };
}
