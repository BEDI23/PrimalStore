import { SITE_URL } from "./site";
import { formatPrix } from "./utils";
import { getWhatsAppForwardUrl } from "./whatsapp";

/**
 * URL publique absolue d'une fiche produit (celle que portent les aperçus
 * Open Graph). SITE_URL a déjà ses « / » finaux retirés : jamais de `//produits`.
 */
export function produitShareUrl(id: number): string {
  return `${SITE_URL}/produits/${id}`;
}

/** Texte de partage : nom du produit et prix final (promotion comprise). */
export function buildShareText(nom: string, prixFinal: number): string {
  return `${nom} — ${formatPrix(prixFinal)}`;
}

export function facebookShareUrl(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

/** Lien WhatsApp sans numéro cible : l'utilisateur choisit le destinataire. */
export function whatsappShareUrl(text: string, url: string): string {
  return getWhatsAppForwardUrl(`${text}\n${url}`);
}
