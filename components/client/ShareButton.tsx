"use client";

import { useState, useSyncExternalStore } from "react";
import { Copy, Facebook, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { facebookShareUrl, whatsappShareUrl } from "@/lib/share";

const BOUTON_CLASSE = "btn-secondary w-full";

const sansAbonnement = () => () => {};
// Détection côté client uniquement : le rendu serveur et l'hydratation partent
// de « pas de partage natif » (menu), puis React bascule sans écart d'hydratation.
const partageNatifDisponible = () =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";

export default function ShareButton({
  url,
  title,
  text,
}: {
  url: string;
  title: string;
  text: string;
}) {
  const natifDisponible = useSyncExternalStore(
    sansAbonnement,
    partageNatifDisponible,
    () => false,
  );
  // Partage natif refusé pour une autre raison qu'une annulation : on bascule
  // durablement sur le menu, ouvert d'emblée pour ne pas obliger à retoucher.
  const [natifEnEchec, setNatifEnEchec] = useState(false);

  async function partagerNatif() {
    try {
      await navigator.share({ title, text, url });
    } catch (erreur) {
      // L'utilisateur a refermé la feuille de partage : rien à signaler.
      if (erreur instanceof DOMException && erreur.name === "AbortError") return;
      setNatifEnEchec(true);
    }
  }

  async function copierLien() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié");
    } catch {
      // Presse-papiers indisponible (contexte non sécurisé) ou permission refusée.
      toast.error("Impossible de copier le lien");
    }
  }

  if (natifDisponible && !natifEnEchec) {
    return (
      <button type="button" className={BOUTON_CLASSE} onClick={partagerNatif}>
        <Share2 className="h-4 w-4 text-primary-dark" aria-hidden="true" />
        Partager
      </button>
    );
  }

  return (
    <DropdownMenu defaultOpen={natifEnEchec}>
      <DropdownMenuTrigger asChild>
        <button type="button" className={BOUTON_CLASSE}>
          <Share2 className="h-4 w-4 text-primary-dark" aria-hidden="true" />
          Partager
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <DropdownMenuItem asChild className="cursor-pointer">
          <a
            href={whatsappShareUrl(text, url)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle aria-hidden="true" />
            WhatsApp
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer">
          <a
            href={facebookShareUrl(url)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Facebook aria-hidden="true" />
            Facebook
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" onSelect={copierLien}>
          <Copy aria-hidden="true" />
          Copier le lien
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
