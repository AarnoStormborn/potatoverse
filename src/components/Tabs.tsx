"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/IconButton";
import { useAuth } from "@/components/Auth";
import { useCollectionHref, useWishlistHref } from "@/lib/collection-link";

export function Tabs() {
  const { signedIn, viewOnly, setViewOnly } = useAuth();
  const collection = useCollectionHref();
  const wishlist = useWishlistHref();
  const path = usePathname();
  const current =
    path === "/items/new" ? "add" : path.startsWith("/wishlist") ? "wishlist" : path === "/login" ? "login" : "collection";
  const mark = (tab: string) => (tab === current ? "page" : undefined);
  async function signOut() {
    setViewOnly(false);
    await fetch("/api/logout", { method: "POST" });
    // A full load, so the server renders again with the new sign-in state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }
  return (
    <nav className="tabs" aria-label="Sections">
      <Link href={collection} aria-current={mark("collection")} aria-label="Collection" title="Collection">
        <Icon name="shelf" size={22} />
      </Link>
      {!signedIn ? (
        <Link href="/login" aria-current={mark("login")} aria-label="Sign in" title="Sign in">
        <Icon name="signIn" size={22} />
      </Link>
      ) : viewOnly ? (
        <button type="button" data-tab="view" aria-label="Edit mode" title="Edit mode" onClick={() => setViewOnly(false)}>
          <Icon name="pencil" size={22} />
        </button>
      ) : (
        <>
          <Link href={wishlist} aria-current={mark("wishlist")} aria-label="Wish list" title="Wish list">
        <Icon name="cart" size={22} />
      </Link>
          <Link href="/items/new" aria-current={mark("add")} aria-label="Add a game" title="Add a game">
        <Icon name="add" size={22} />
      </Link>
          <button type="button" data-tab="view" aria-label="View only" title="View only" onClick={() => setViewOnly(true)}>
            <Icon name="eye" size={22} />
          </button>
          <button type="button" data-tab="signout" aria-label="Sign out" title="Sign out" onClick={signOut}>
            <Icon name="signOut" size={22} />
          </button>
        </>
      )}
    </nav>
  );
}
