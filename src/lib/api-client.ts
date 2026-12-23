// All browser data access lives here so components can be restyled freely.
import type { FilterOptions, ItemDetail, ItemPage, Wish, WishDetail, WishPage } from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (response.status === 204) return undefined as T;
  if (response.status === 401) {
    // The session ran out while the page was open.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const details = body?.details?.map((d: { field: string; message: string }) => `${d.field}: ${d.message}`);
    throw new Error(details?.join("; ") || body?.error || `Request failed (${response.status})`);
  }
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(data),
});

export type LinkKind = "rulebooks" | "videos" | "notes";

export const api = {
  list: (query: string) => request<ItemPage>(`/api/items?${query}`),
  filters: () => request<FilterOptions>("/api/filters"),
  get: (id: number | string) => request<ItemDetail>(`/api/items/${id}`),
  create: (data: unknown) => request<ItemDetail>("/api/items", json("POST", data)),
  update: (id: number, data: unknown) => request<ItemDetail>(`/api/items/${id}`, json("PATCH", data)),
  remove: (id: number) => request<void>(`/api/items/${id}`, { method: "DELETE" }),
  sendToWishlist: (id: number) => request<void>(`/api/items/${id}/wishlist`, { method: "POST" }),
  wish: (id: number | string) => request<WishDetail>(`/api/wishlist/${id}`),
  searchWishes: (query: string) => request<WishPage>(`/api/wishlist/search?${query}`),
  wishFilters: () => request<FilterOptions>("/api/wishlist/filters"),
  wishes: () => request<Wish[]>("/api/wishlist"),
  createWish: (data: unknown) => request<Wish>("/api/wishlist", json("POST", data)),
  updateWish: (id: number, data: unknown) => request<Wish>(`/api/wishlist/${id}`, json("PATCH", data)),
  removeWish: (id: number) => request<void>(`/api/wishlist/${id}`, { method: "DELETE" }),
  acquireWish: (id: number) => request<ItemDetail>(`/api/wishlist/${id}/acquire`, { method: "POST" }),
  addLink: (id: number, kind: LinkKind, data: unknown) => request(`/api/items/${id}/${kind}`, json("POST", data)),
  updateLink: (id: number, kind: LinkKind, linkId: number, data: unknown) =>
    request(`/api/items/${id}/${kind}/${linkId}`, json("PATCH", data)),
  removeLink: (id: number, kind: LinkKind, linkId: number) =>
    request<void>(`/api/items/${id}/${kind}/${linkId}`, { method: "DELETE" }),
  addPhotoUrl: (id: number, data: unknown) => request(`/api/items/${id}/photos`, json("POST", data)),
  uploadPhoto: (id: number, form: FormData) => request(`/api/items/${id}/photos`, { method: "POST", body: form }),
  setCover: (id: number, photoId: number) =>
    request(`/api/items/${id}/photos/${photoId}`, json("PATCH", { isCover: true })),
  setCaption: (id: number, photoId: number, caption: string) =>
    request(`/api/items/${id}/photos/${photoId}`, json("PATCH", { caption })),
  removePhoto: (id: number, photoId: number) =>
    request<void>(`/api/items/${id}/photos/${photoId}`, { method: "DELETE" }),
};
