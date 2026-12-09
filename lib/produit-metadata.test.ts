import { describe, it, expect } from "vitest";
import { buildProduitMetadata } from "./produit-metadata";
import type { Produit } from "./api/types";

const produitBase: Produit = {
  id: 7,
  nom: "Huile",
  slug: null,
  prix: 15000,
  descriptionCourte: "Bio",
  descriptionLongue: "Huile de palme bio, pressée à froid, bouteille de 1 litre.",
  badge: null,
  imageUrl: "https://cdn.x/a.jpg",
  videoUrl: null,
  sousCategorieId: 1,
  actif: true,
  createdAt: "2026-07-21T10:00:00.000Z",
  updatedAt: "2026-07-21T10:00:00.000Z",
  promotion: { prixPromo: 12500, dateFin: "2026-12-31T00:00:00.000Z" },
};

describe("buildProduitMetadata", () => {
  it("renseigne titre, description et canonical", () => {
    const meta = buildProduitMetadata(produitBase, "Plamastore");
    expect(meta.title).toBe("Huile — Plamastore");
    expect(meta.description).toBe("Bio");
    expect(meta.alternates?.canonical).toBe("/produits/7");
  });

  it("renseigne l'Open Graph complet avec l'image du produit", () => {
    const meta = buildProduitMetadata(produitBase, "Plamastore");
    expect(meta.openGraph).toMatchObject({
      type: "website",
      siteName: "Plamastore",
      locale: "fr_FR",
      url: "/produits/7",
      title: "Huile",
      images: [{ url: "https://cdn.x/a.jpg", alt: "Huile" }],
    });
  });

  it("demande une carte Twitter en grand format avec l'image", () => {
    const meta = buildProduitMetadata(produitBase, "Plamastore");
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      images: ["https://cdn.x/a.jpg"],
    });
  });

  it("expose le prix promo et la devise XOF", () => {
    const meta = buildProduitMetadata(produitBase, "Plamastore");
    expect(meta.other?.["product:price:amount"]).toBe("12500");
    expect(meta.other?.["product:price:currency"]).toBe("XOF");
  });

  it("expose le prix normal sans promotion", () => {
    const meta = buildProduitMetadata(
      { ...produitBase, promotion: null },
      "Plamastore",
    );
    expect(meta.other?.["product:price:amount"]).toBe("15000");
    expect(meta.other?.["product:price:currency"]).toBe("XOF");
  });

  it("n'expose aucune image quand l'image est factice", () => {
    const meta = buildProduitMetadata(
      { ...produitBase, imageUrl: "https://placehold.co/200x400" },
      "Plamastore",
    );
    expect(meta.openGraph).toBeDefined();
    expect(meta.openGraph).not.toHaveProperty("images");
    expect(meta.twitter).toBeDefined();
    expect(meta.twitter).not.toHaveProperty("images");
  });

  it("se rabat sur la description longue tronquée si la courte est vide", () => {
    const longue = "x".repeat(300);
    const meta = buildProduitMetadata(
      { ...produitBase, descriptionCourte: "  ", descriptionLongue: longue },
      "Plamastore",
    );
    expect(typeof meta.description).toBe("string");
    expect((meta.description as string).length).toBeLessThanOrEqual(200);
    expect(meta.description).toMatch(/^x+…$/);
  });

  it("omet la description si les deux descriptions sont vides", () => {
    const meta = buildProduitMetadata(
      { ...produitBase, descriptionCourte: "", descriptionLongue: "" },
      "Plamastore",
    );
    expect(meta.description).toBeUndefined();
  });
});
