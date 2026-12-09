"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { produitsService } from "@/lib/api/services";
import { keys } from "@/lib/api/keys";
import { getApiError, getApiErrorMessage } from "@/lib/api/http";
import type {
  Produit,
  CreateProduitInput,
  UpdateProduitInput,
  ProduitFilters,
  ApiListResponse,
  Reseau,
} from "@/lib/api/types";

// ── Public ────────────────────────────────────────────────────────────────────

export function useProduits(filters?: ProduitFilters) {
  return useQuery<ApiListResponse<Produit>>({
    queryKey: keys.produits.publicList(filters),
    queryFn: () => produitsService.publicList(filters),
  });
}

export function useProduit(id: number, enabled = true) {
  return useQuery<Produit>({
    queryKey: keys.produits.publicDetail(id),
    queryFn: () => produitsService.publicById(id),
    enabled: enabled && Number.isFinite(id),
  });
}

// ── Admin ─────────────────────────────────────────────────────────────────────

/** Intervalle de rafraîchissement de la liste tant qu'une publication réseau est en cours. */
const PUBLICATIONS_REFETCH_MS = 5_000;

/** `true` si au moins un produit a une publication réseau encore `en_cours`. */
export function hasPublicationEnCours(produits: Produit[]): boolean {
  return produits.some((p) =>
    p.publicationsSociales?.some((pub) => pub.statut === "en_cours")
  );
}

export function useProduitsAdmin(filters?: ProduitFilters) {
  return useQuery<ApiListResponse<Produit>>({
    queryKey: keys.produits.adminList(filters),
    queryFn: () => produitsService.adminList(filters),
    // Les publications Facebook/Instagram se terminent en arrière-plan côté API :
    // on sonde la liste tant que l'une est en cours, puis on s'arrête.
    refetchInterval: (query) =>
      hasPublicationEnCours(query.state.data?.data ?? [])
        ? PUBLICATIONS_REFETCH_MS
        : false,
  });
}

export function useProduitAdmin(id: number, enabled = true) {
  return useQuery<Produit>({
    queryKey: keys.produits.adminDetail(id),
    queryFn: () => produitsService.adminById(id),
    enabled: enabled && Number.isFinite(id),
  });
}

export function useCreateProduit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProduitInput) => produitsService.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.produits.all }),
  });
}

export function useUpdateProduit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateProduitInput }) =>
      produitsService.update(id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.produits.all }),
  });
}

export function useDeleteProduit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => produitsService.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.produits.all }),
  });
}

const MESSAGE_DEJA_RELANCEE = "Cette publication a déjà été relancée ou publiée.";

/**
 * Relance la publication d'un réseau en échec. Meta non configuré ne produit pas d'erreur
 * ici : l'API répond 202 et la ligne repasse en `echec` avec son message. Erreurs possibles :
 * 409 (la ligne n'est plus en échec : déjà relancée ou publiée) et 404, signalées en toast.
 */
export function useRelancerPublication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reseau }: { id: number; reseau: Reseau }) =>
      produitsService.relancerPublication(id, reseau),
    onError: (error) => {
      toast.error(
        getApiError(error).status === 409
          ? MESSAGE_DEJA_RELANCEE
          : getApiErrorMessage(error)
      );
    },
    // Succès ou erreur : la liste est rafraîchie (après un 409, la ligne affichée est périmée).
    // Promesse retournée : la mutation reste « pending » jusqu'au rafraîchissement, ce qui
    // garde le bouton « Réessayer » désactivé (pas de double relance).
    onSettled: () => qc.invalidateQueries({ queryKey: keys.produits.all }),
  });
}
