// @vitest-environment jsdom
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, type Query } from "@tanstack/react-query";
import { AxiosError, type AxiosResponse } from "axios";
import { keys } from "@/lib/api/keys";
import type { ApiListResponse, Produit, PublicationSociale } from "@/lib/api/types";

const { relancerPublication, adminList, toastError } = vi.hoisted(() => ({
  relancerPublication: vi.fn(),
  adminList: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/lib/api/services", () => ({
  produitsService: { relancerPublication, adminList },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: toastError } }));

import { hasPublicationEnCours, useProduitsAdmin, useRelancerPublication } from "./use-produits";

const publication = (statut: PublicationSociale["statut"]): PublicationSociale => ({
  reseau: "facebook",
  statut,
  postUrl: null,
  erreur: null,
  updatedAt: "2026-12-09T10:00:00.000Z",
});

const produit = (id: number, publicationsSociales?: PublicationSociale[]) =>
  ({ id, nom: `P${id}`, publicationsSociales }) as Produit;

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return { client, wrapper };
}

beforeEach(() => {
  relancerPublication.mockReset();
  adminList.mockReset();
  toastError.mockReset();
});

describe("hasPublicationEnCours", () => {
  it("true dès qu'un produit a une publication en_cours", () => {
    expect(
      hasPublicationEnCours([
        produit(1, [publication("publie")]),
        produit(2, [publication("echec"), publication("en_cours")]),
      ])
    ).toBe(true);
  });

  it("false si aucune publication n'est en_cours", () => {
    expect(
      hasPublicationEnCours([produit(1, [publication("publie"), publication("echec")])])
    ).toBe(false);
  });

  it("false si aucun produit n'a de publication (champ absent, vide, ou liste vide)", () => {
    expect(hasPublicationEnCours([produit(1), produit(2, [])])).toBe(false);
    expect(hasPublicationEnCours([])).toBe(false);
  });
});

describe("useProduitsAdmin : refetchInterval", () => {
  async function intervalFor(produits: Produit[]) {
    adminList.mockResolvedValue({ data: produits } as ApiListResponse<Produit>);
    const { client, wrapper } = setup();
    const { result } = renderHook(() => useProduitsAdmin(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const query = client.getQueryCache().find({ queryKey: keys.produits.adminList() })!;
    const { refetchInterval } = query.observers[0].options;
    expect(typeof refetchInterval).toBe("function");
    return (refetchInterval as (q: Query) => number | false | undefined)(query as Query);
  }

  it("5 s tant qu'une publication est en cours", async () => {
    expect(await intervalFor([produit(1, [publication("en_cours")])])).toBe(5_000);
  });

  it("désactivé sinon", async () => {
    expect(await intervalFor([produit(1, [publication("publie")])])).toBe(false);
  });
});

describe("useRelancerPublication", () => {
  it("appelle le service puis invalide les produits", async () => {
    relancerPublication.mockResolvedValue(undefined);
    const { client, wrapper } = setup();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useRelancerPublication(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ id: 7, reseau: "instagram" });
    });

    expect(relancerPublication).toHaveBeenCalledWith(7, "instagram");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: keys.produits.all });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("en cas d'erreur API : toast avec le message de l'API", async () => {
    relancerPublication.mockRejectedValue(
      new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 400,
        data: { error: { code: "BAD_REQUEST", message: "Cette publication n'est pas en échec." } },
      } as AxiosResponse)
    );
    const { wrapper } = setup();
    const { result } = renderHook(() => useRelancerPublication(), { wrapper });

    act(() => result.current.mutate({ id: 7, reseau: "facebook" }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Cette publication n'est pas en échec.")
    );
  });
});
