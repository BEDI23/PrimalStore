// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Produit } from "@/lib/api/types";

const { useProduitsAdmin } = vi.hoisted(() => ({ useProduitsAdmin: vi.fn() }));

vi.mock("@/lib/api/hooks", () => ({
  useProduitsAdmin,
  useUpdateProduit: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/components/admin/PublicationsSocialesCell", () => ({
  default: () => <span>cellule réseaux</span>,
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

import ProduitsTable from "./ProduitsTable";

const produit = { id: 1, nom: "Robe wax", prix: 15000, actif: true, imageUrl: "" } as Produit;

beforeEach(() => useProduitsAdmin.mockReset());

describe("ProduitsTable", () => {
  it("erreur de chargement sans donnée : message d'erreur", () => {
    useProduitsAdmin.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(<ProduitsTable />);

    expect(screen.getByText(/Erreur lors du chargement des produits/)).toBeInTheDocument();
  });

  it("erreur d'un rafraîchissement en arrière-plan : le tableau reste affiché", () => {
    useProduitsAdmin.mockReturnValue({
      data: { data: [produit] },
      isLoading: false,
      isError: true,
    });
    render(<ProduitsTable />);

    expect(screen.getByText("Robe wax")).toBeInTheDocument();
    expect(screen.queryByText(/Erreur lors du chargement des produits/)).not.toBeInTheDocument();
  });

  it("chargement réussi : le tableau est affiché", () => {
    useProduitsAdmin.mockReturnValue({
      data: { data: [produit] },
      isLoading: false,
      isError: false,
    });
    render(<ProduitsTable />);

    expect(screen.getByText("Robe wax")).toBeInTheDocument();
  });
});
