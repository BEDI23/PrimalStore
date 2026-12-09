import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildShareText,
  facebookShareUrl,
  produitShareUrl,
  whatsappShareUrl,
} from "./share";
import { formatPrix } from "./utils";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("produitShareUrl", () => {
  // SITE_URL est figé à l'import du module : on réimporte après avoir stubbé l'env.
  async function produitShareUrlAvecSite(site: string) {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", site);
    vi.resetModules();
    return (await import("./share")).produitShareUrl;
  }

  it("retombe sur plamastore.net quand NEXT_PUBLIC_SITE_URL est absente", async () => {
    const url = await produitShareUrlAvecSite("");
    expect(url(7)).toBe("https://plamastore.net/produits/7");
  });

  it("utilise NEXT_PUBLIC_SITE_URL quand elle est définie", async () => {
    const url = await produitShareUrlAvecSite("https://exemple.test");
    expect(url(7)).toBe("https://exemple.test/produits/7");
  });

  it("n'introduit jamais de // devant /produits si l'URL finit par /", async () => {
    const url = await produitShareUrlAvecSite("https://exemple.test/");
    expect(url(7)).toBe("https://exemple.test/produits/7");
  });

  it("expose une URL absolue de fiche produit", () => {
    expect(produitShareUrl(42)).toMatch(/^https?:\/\/[^/]+\/produits\/42$/);
  });
});

describe("buildShareText", () => {
  it("assemble le nom et le prix final au format formatPrix", () => {
    expect(buildShareText("Huile", 12500)).toBe(`Huile — ${formatPrix(12500)}`);
  });

  it("garde le séparateur de milliers et la devise du prix", () => {
    expect(buildShareText("Huile", 12500)).toMatch(/^Huile — 12\s500 FCFA$/);
  });
});

describe("facebookShareUrl", () => {
  it("encode l'URL partagée dans le paramètre u", () => {
    expect(facebookShareUrl("https://plamastore.net/produits/7")).toBe(
      "https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fplamastore.net%2Fproduits%2F7",
    );
  });
});

describe("whatsappShareUrl", () => {
  const url = "https://plamastore.net/produits/7";
  const text = `Huile — ${formatPrix(12500)}`;

  it("ouvre le sélecteur de contact WhatsApp (sans numéro cible)", () => {
    expect(whatsappShareUrl(text, url).startsWith("https://wa.me/?text=")).toBe(
      true,
    );
  });

  it("transporte le texte puis le lien, séparés par un retour à la ligne", () => {
    const lien = whatsappShareUrl(text, url);
    const message = decodeURIComponent(lien.slice("https://wa.me/?text=".length));
    expect(message).toBe(`${text}\n${url}`);
  });
});
