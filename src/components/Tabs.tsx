"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/IconButton";
import { useAuth } from "@/components/Auth";
import { useCollectionHref } from "@/lib/collection-link";

export function Tabs() {
  const { signedIn, viewOnly, setViewOnly } = useAuth();
  const collection = useCollectionHref();
  const path = usePathname();
  const current =
    path === "/items/new" ? "add" : path === "/wishlist" ? "wishlist" : path === "/login" ? "login" : "collection";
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
      <Link href={collection} aria-current={mark("collection")}>
        Collection
      </Link>
      {!signedIn ? (
        <Link href="/login" aria-current={mark("login")}>
          Sign in
        </Link>
      ) : viewOnly ? (
        <button type="button" onClick={() => setViewOnly(false)}>
          Edit mode
        </button>
      ) : (
        <>
          <Link href="/wishlist" aria-current={mark("wishlist")}>
            Wish list
          </Link>
          <Link href="/items/new" aria-current={mark("add")}>
            Add a game
          </Link>
          <button type="button" data-tab="view" aria-label="View only" title="View only" onClick={() => setViewOnly(true)}>
            <Icon name="eye" />
          </button>
          <button type="button" data-tab="signout" aria-label="Sign out" title="Sign out" onClick={signOut}>
            <Icon name="signOut" />
          </button>
        </>
      )}
    </nav>
  );
}
