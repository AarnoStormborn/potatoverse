// The way back to the collection keeps the filters and sorting you left it with.
import { useStored } from "./browser-store";

export const COLLECTION_QUERY = "potatoverse.collection";

export function useCollectionHref(): string {
  const query = useStored("sessionStorage", COLLECTION_QUERY);
  return query ? `/?${query}` : "/";
}

export const WISHLIST_QUERY = "potatoverse.wishlist";

export function useWishlistHref(): string {
  const query = useStored("sessionStorage", WISHLIST_QUERY);
  return query ? `/wishlist?${query}` : "/wishlist";
}
