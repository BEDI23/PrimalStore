// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithClient } from "./test-utils";

// Polyfill ResizeObserver (Radix Select) pour jsdom.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// ── Fonctions mock hoistées ───────────────────────────────────────────────────
const {
  mockPush,
  mockRefresh,
  mockCategoriesAdminList,
  mockSousCategoriesAdminList,
  mockSousCategorieById,
  mockProduitById,
  mockProduitCreate,
  mockProduitUpdate,
  mockUpload,
} = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
  mockCategoriesAdminList: vi.fn(),
  mockSousCategoriesAdminList: vi.fn(),
  mockSousCategorieById: vi.fn(),
  mockProduitById: vi.fn(),
  mockProduitCreate: vi.fn(),
  mockProduitUpdate: vi.fn(),
  mockUpload: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh, back: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/lib/api/services", () => ({
  categoriesService: { adminList: mockCategoriesAdminList },
  sousCategoriesService: {
    adminList: mockSousCategoriesAdminList,
    adminById: mockSousCategorieById,
  },
  produitsService: {
    adminById: mockProduitById,
    create: mockProduitCreate,
    update: mockProduitUpdate,
  },
  uploadsService: { upload: mockUpload },
  ageService: { confirm: vi.fn() },
}));

import ProduitForm from "./ProduitForm";

// Produit existant utilisé pour les tests d'édition.
const PRODUIT_EXISTANT = {
  id: 42,
  nom: "Huile de massage",
  slug: "huile-de-massage",
  prix: 5000,
  descriptionCourte: "Huile relaxante",
  descriptionLongue: "Huile relaxante aux huiles essentielles.",
  badge: null,
  imageUrl: "https://cdn.test/huile.jpg",
  videoUrl: null,
  sousCategorieId: 12,
  actif: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  medias: [
    {
      id: 1,
      type: "image",
      url: "https://cdn.test/huile.jpg",
      posterUrl: null,
      mimeType: "image/jpeg",
      size: 1234,
      position: 0,
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockCategoriesAdminList.mockResolvedValue([
    { id: 1, nom: "Bien-être", slug: "bien-etre" },
  ]);
  mockSousCategoriesAdminList.mockResolvedValue([
    { id: 12, categorieId: 1, nom: "Massage", slug: "massage" },
  ]);
  mockSousCategorieById.mockResolvedValue({
    id: 12,
    categorieId: 1,
    nom: "Massage",
    slug: "massage",
  });
  mockProduitById.mockResolvedValue(PRODUIT_EXISTANT);
  mockUpload.mockResolvedValue({
    publicUrl: "https://cdn.test/nouveau.jpg",
    mimeType: "image/jpeg",
    size: 1234,
  });
});

// ── Outils pour la publication réseaux sociaux ───────────────────────────────

const PUBLICATION_FACEBOOK = {
  reseau: "facebook",
  statut: "publie",
  postUrl: "https://facebook.com/primal/posts/1",
  erreur: null,
  updatedAt: "2026-02-01T00:00:00.000Z",
};

const switchPublier = () =>
  screen.queryByRole("switch", { name: /Publier sur Facebook et Instagram/ });
const switchActif = () => screen.getByRole("switch", { name: /^Actif$/ });

/** Radix Select synchronise un <select> natif caché : jsdom ne gère pas l'ouverture du dropdown. */
const nativeSelects = () =>
  Array.from(document.querySelectorAll("select")) as HTMLSelectElement[];

async function choisirCategorie(
  user: ReturnType<typeof userEvent.setup>,
  nomCategorie: string,
  categorieId: string
) {
  await screen.findByRole("option", { name: nomCategorie, hidden: true });
  await user.selectOptions(nativeSelects()[0], categorieId);
}

/** Payload envoyé au service (1er appel) : sert à vérifier l'absence de clé. */
const payloadCree = () => mockProduitCreate.mock.calls[0][0] as Record<string, unknown>;
const payloadMisAJour = () => mockProduitUpdate.mock.calls[0][1] as Record<string, unknown>;

/** Remplit un formulaire de création valide (hors case de publication). */
async function remplirCreation(
  user: ReturnType<typeof userEvent.setup>,
  { categorie = "Bien-être", categorieId = "1" } = {}
) {
  await choisirCategorie(user, categorie, categorieId);
  await screen.findByRole("option", { name: "Massage", hidden: true });
  await waitFor(() => expect(nativeSelects()[1]).toBeEnabled());
  await user.selectOptions(nativeSelects()[1], "12");

  await user.type(screen.getByRole("textbox", { name: /^Nom/ }), "Huile neuve");
  const prix = screen.getByRole("spinbutton", { name: /Prix/ });
  await user.clear(prix);
  await user.type(prix, "7000");
  await user.type(
    screen.getByRole("textbox", { name: /Description courte/ }),
    "Courte"
  );
  await user.type(
    screen.getByRole("textbox", { name: /Description longue/ }),
    "Longue description"
  );

  fireEvent.change(screen.getByLabelText("Choisir des images"), {
    target: {
      files: [new File(["x"], "huile.jpg", { type: "image/jpeg" })],
    },
  });
  await screen.findByLabelText("Supprimer l'image 1");
}

/** Attend que le produit édité soit chargé ET sa catégorie parente dérivée. */
async function attendreEdition() {
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: /^Nom/ })).toHaveValue(
      "Huile de massage"
    )
  );
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: /^Catégorie/ })).toHaveTextContent(
      "Bien-être"
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe("ProduitForm (édition)", () => {
  it("pré-remplit le formulaire avec le produit à modifier", async () => {
    renderWithClient(<ProduitForm produitId={42} />);

    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: /^Nom/ })).toHaveValue(
        "Huile de massage"
      )
    );
    expect(screen.getByRole("spinbutton", { name: /Prix/ })).toHaveValue(5000);
    expect(
      screen.getByRole("textbox", { name: /Description courte/ })
    ).toHaveValue("Huile relaxante");
    expect(
      screen.getByRole("button", { name: /Mettre à jour/ })
    ).toBeInTheDocument();
  });

  it("met à jour le produit via update (et non create)", async () => {
    mockProduitUpdate.mockResolvedValue({ ...PRODUIT_EXISTANT, prix: 6500 });
    const user = userEvent.setup();
    renderWithClient(<ProduitForm produitId={42} />);

    const prix = screen.getByRole("spinbutton", { name: /Prix/ });
    await waitFor(() => expect(prix).toHaveValue(5000));

    await user.clear(prix);
    await user.type(prix, "6500");
    await user.click(screen.getByRole("button", { name: /Mettre à jour/ }));

    await waitFor(() =>
      expect(mockProduitUpdate).toHaveBeenCalledWith(
        42,
        expect.objectContaining({
          nom: "Huile de massage",
          prix: 6500,
          sousCategorieId: 12,
          actif: true,
          badge: null,
          medias: [
            expect.objectContaining({
              type: "image",
              url: "https://cdn.test/huile.jpg",
            }),
          ],
        })
      )
    );
    expect(mockProduitCreate).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith("/admin/produits");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Publication Facebook et Instagram
// ─────────────────────────────────────────────────────────────────────────────

describe("ProduitForm (création) : publication réseaux", () => {
  beforeEach(() => {
    mockProduitCreate.mockResolvedValue({ ...PRODUIT_EXISTANT, id: 99 });
  });

  it("affiche la case, cochée par défaut, et envoie publierReseaux: true", async () => {
    const user = userEvent.setup();
    renderWithClient(<ProduitForm />);
    await remplirCreation(user);

    expect(switchPublier()).toBeInTheDocument();
    expect(switchPublier()).toBeChecked();

    await user.click(screen.getByRole("button", { name: /Créer le produit/ }));

    await waitFor(() =>
      expect(mockProduitCreate).toHaveBeenCalledWith(
        expect.objectContaining({ nom: "Huile neuve", publierReseaux: true })
      )
    );
  });

  it("n'envoie pas la clé publierReseaux une fois la case décochée", async () => {
    const user = userEvent.setup();
    renderWithClient(<ProduitForm />);
    await remplirCreation(user);

    await user.click(switchPublier()!);
    expect(switchPublier()).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: /Créer le produit/ }));

    await waitFor(() => expect(mockProduitCreate).toHaveBeenCalledTimes(1));
    expect(payloadCree()).toMatchObject({ nom: "Huile neuve" });
    expect(payloadCree()).not.toHaveProperty("publierReseaux");
  });

  it("n'affiche pas la case tant qu'aucune catégorie n'est choisie", async () => {
    const user = userEvent.setup();
    renderWithClient(<ProduitForm />);
    await screen.findByRole("option", { name: "Bien-être", hidden: true });

    expect(switchPublier()).not.toBeInTheDocument();

    await choisirCategorie(user, "Bien-être", "1");
    expect(switchPublier()).toBeInTheDocument();
  });

  it("explique que la publication n'a lieu qu'une fois, sans mise à jour des posts", async () => {
    const user = userEvent.setup();
    renderWithClient(<ProduitForm />);
    await choisirCategorie(user, "Bien-être", "1");

    expect(switchPublier()).toHaveAccessibleDescription(
      /une seule fois.*ne met pas à jour les posts/i
    );
  });

  it("masque la case et n'envoie pas publierReseaux pour une catégorie 18+", async () => {
    mockCategoriesAdminList.mockResolvedValue([
      { id: 1, nom: "Bien-être", slug: "bien-etre", isAdult: false },
      { id: 2, nom: "Adulte", slug: "adulte", isAdult: true },
    ]);
    const user = userEvent.setup();
    renderWithClient(<ProduitForm />);
    await remplirCreation(user, { categorie: "Adulte", categorieId: "2" });

    expect(switchPublier()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Créer le produit/ }));

    await waitFor(() => expect(mockProduitCreate).toHaveBeenCalledTimes(1));
    expect(payloadCree()).not.toHaveProperty("publierReseaux");
  });

  it("masque la case quand « Actif » est décoché, et la réaffiche quand on le recoche", async () => {
    const user = userEvent.setup();
    renderWithClient(<ProduitForm />);
    await choisirCategorie(user, "Bien-être", "1");
    expect(switchPublier()).toBeInTheDocument();

    await user.click(switchActif());
    expect(switchPublier()).not.toBeInTheDocument();

    await user.click(switchActif());
    expect(switchPublier()).toBeInTheDocument();
  });

  it("n'envoie pas publierReseaux quand le produit est créé inactif", async () => {
    const user = userEvent.setup();
    renderWithClient(<ProduitForm />);
    await remplirCreation(user);

    await user.click(switchActif());
    await user.click(screen.getByRole("button", { name: /Créer le produit/ }));

    await waitFor(() => expect(mockProduitCreate).toHaveBeenCalledTimes(1));
    expect(payloadCree()).toMatchObject({ actif: false });
    expect(payloadCree()).not.toHaveProperty("publierReseaux");
  });
});

describe("ProduitForm (édition) : publication réseaux", () => {
  it("produit sans publication : case visible et décochée, clé publierReseaux absente du payload", async () => {
    mockProduitUpdate.mockResolvedValue(PRODUIT_EXISTANT);
    const user = userEvent.setup();
    renderWithClient(<ProduitForm produitId={42} />);
    await attendreEdition();

    expect(switchPublier()).toBeInTheDocument();
    expect(switchPublier()).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: /Mettre à jour/ }));
    await waitFor(() => expect(mockProduitUpdate).toHaveBeenCalledTimes(1));
    expect(payloadMisAJour()).toMatchObject({ nom: "Huile de massage" });
    expect(payloadMisAJour()).not.toHaveProperty("publierReseaux");
  });

  it("produit sans publication : cocher la case envoie publierReseaux: true", async () => {
    mockProduitUpdate.mockResolvedValue(PRODUIT_EXISTANT);
    const user = userEvent.setup();
    renderWithClient(<ProduitForm produitId={42} />);
    await attendreEdition();

    await user.click(switchPublier()!);
    await user.click(screen.getByRole("button", { name: /Mettre à jour/ }));

    await waitFor(() =>
      expect(mockProduitUpdate).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ publierReseaux: true })
      )
    );
  });

  it("produit déjà publié : case absente, rappel dans le formulaire, clé publierReseaux absente", async () => {
    mockProduitById.mockResolvedValue({
      ...PRODUIT_EXISTANT,
      publicationsSociales: [PUBLICATION_FACEBOOK],
    });
    mockProduitUpdate.mockResolvedValue(PRODUIT_EXISTANT);
    const user = userEvent.setup();
    renderWithClient(<ProduitForm produitId={42} />);
    await attendreEdition();

    expect(switchPublier()).not.toBeInTheDocument();
    expect(
      screen.getByText(/Déjà envoyé sur les réseaux.*colonne Réseaux/)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Mettre à jour/ }));
    await waitFor(() => expect(mockProduitUpdate).toHaveBeenCalledTimes(1));
    expect(payloadMisAJour()).not.toHaveProperty("publierReseaux");
  });

  it("produit jamais publié : pas de rappel « Déjà envoyé »", async () => {
    renderWithClient(<ProduitForm produitId={42} />);
    await attendreEdition();

    expect(screen.queryByText(/Déjà envoyé sur les réseaux/)).not.toBeInTheDocument();
  });

  it("produit d'une catégorie 18+ : case absente", async () => {
    mockCategoriesAdminList.mockResolvedValue([
      { id: 1, nom: "Bien-être", slug: "bien-etre", isAdult: true },
    ]);
    renderWithClient(<ProduitForm produitId={42} />);
    await attendreEdition();

    expect(switchPublier()).not.toBeInTheDocument();
  });
});
