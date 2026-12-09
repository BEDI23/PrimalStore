// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { PublicationSociale } from "@/lib/api/types";

const { mutate, state } = vi.hoisted(() => ({
  mutate: vi.fn(),
  state: { isPending: false },
}));

vi.mock("@/lib/api/hooks/use-produits", () => ({
  useRelancerPublication: () => ({ mutate, isPending: state.isPending }),
}));

import PublicationsSocialesCell from "./PublicationsSocialesCell";

const pub = (p: Partial<PublicationSociale> & Pick<PublicationSociale, "reseau" | "statut">): PublicationSociale => ({
  postUrl: null,
  erreur: null,
  updatedAt: "2026-12-09T10:00:00.000Z",
  ...p,
});

/** Ligne d'un réseau dans la cellule (libellé + statut). */
const row = (label: string) => within(screen.getByText(label).closest("li") as HTMLElement);

beforeEach(() => {
  mutate.mockReset();
  state.isPending = false;
});

describe("PublicationsSocialesCell", () => {
  it("publie : lien « Publié » vers le post, dans un nouvel onglet", () => {
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[
          pub({ reseau: "facebook", statut: "publie", postUrl: "https://facebook.com/post/1" }),
        ]}
      />
    );
    const link = row("Facebook").getByRole("link", {
      name: /Publié sur Facebook.*nouvel onglet/,
    });
    expect(link).toHaveTextContent("Publié");
    expect(link).toHaveAttribute("href", "https://facebook.com/post/1");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  it("publie sans postUrl : « Publié » en texte simple, sans lien", () => {
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[pub({ reseau: "instagram", statut: "publie", postUrl: null })]}
      />
    );
    expect(row("Instagram").getByText("Publié")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("en cours : affiche « En cours », sans bouton de relance", () => {
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[pub({ reseau: "facebook", statut: "en_cours" })]}
      />
    );
    expect(row("Facebook").getByText("En cours")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Réessayer/ })).not.toBeInTheDocument();
  });

  it("échec : le message d'erreur est affiché en texte sous le statut, titre complet en title", () => {
    const erreur = "Instagram : (#190) Error validating access token";
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[pub({ reseau: "instagram", statut: "echec", erreur })]}
      />
    );
    const instagram = row("Instagram");
    const message = instagram.getByText(erreur);
    expect(message).toBeVisible();
    expect(message).toHaveAttribute("title", erreur);
    expect(message).toHaveClass("break-words", "line-clamp-3");
    // Sous le statut : le statut précède le message dans la ligne.
    expect(
      instagram.getByText("Échec").compareDocumentPosition(message) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("échec : « Réessayer » porte le réseau dans son nom et décrit l'erreur (aria-describedby)", () => {
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[
          pub({ reseau: "facebook", statut: "echec", erreur: "Meta injoignable" }),
          pub({ reseau: "instagram", statut: "echec", erreur: "Token expiré" }),
        ]}
      />
    );
    const instagram = screen.getByRole("button", { name: /Réessayer la publication Instagram/ });
    const facebook = screen.getByRole("button", { name: /Réessayer la publication Facebook/ });
    expect(instagram).toHaveAccessibleDescription("Token expiré");
    expect(facebook).toHaveAccessibleDescription("Meta injoignable");
    // Cible tactile d'au moins 36 px de haut.
    expect(instagram).toHaveClass("min-h-9");
  });

  it("échec sans message : pas de texte d'erreur ni de description", () => {
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[pub({ reseau: "instagram", statut: "echec", erreur: null })]}
      />
    );
    const bouton = screen.getByRole("button", { name: /Réessayer la publication Instagram/ });
    expect(bouton).not.toHaveAttribute("aria-describedby");
    expect(row("Instagram").getByText("Échec")).toBeInTheDocument();
  });

  it("échec : « Réessayer » relance le bon réseau", () => {
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[
          pub({ reseau: "facebook", statut: "publie", postUrl: "https://facebook.com/post/1" }),
          pub({ reseau: "instagram", statut: "echec", erreur: "Token expiré" }),
        ]}
      />
    );
    const instagram = row("Instagram");
    expect(instagram.getByText("Échec")).toBeInTheDocument();

    fireEvent.click(instagram.getByRole("button", { name: /Réessayer la publication Instagram/ }));

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({ id: 7, reseau: "instagram" });
    // Facebook est publié : pas de bouton chez lui.
    expect(row("Facebook").queryByRole("button")).not.toBeInTheDocument();
  });

  it("relance en cours : « Réessayer » est désactivé (pas de double clic)", () => {
    state.isPending = true;
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[pub({ reseau: "instagram", statut: "echec", erreur: "boom" })]}
      />
    );
    const button = screen.getByRole("button", { name: /Réessayer/ });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(mutate).not.toHaveBeenCalled();
  });

  it("aucune publication : « — » pour chacun des deux réseaux", () => {
    render(<PublicationsSocialesCell produitId={7} publications={[]} />);
    expect(row("Facebook").getByText("—")).toBeInTheDocument();
    expect(row("Instagram").getByText("—")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("publications absentes (undefined) : « — » pour chacun des deux réseaux", () => {
    render(<PublicationsSocialesCell produitId={7} />);
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("un seul réseau renseigné : l'autre reste à « — »", () => {
    render(
      <PublicationsSocialesCell
        produitId={7}
        publications={[pub({ reseau: "facebook", statut: "en_cours" })]}
      />
    );
    expect(row("Facebook").getByText("En cours")).toBeInTheDocument();
    expect(row("Instagram").getByText("—")).toBeInTheDocument();
  });
});
