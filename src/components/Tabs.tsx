"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSignedIn } from "@/components/Auth";

export function Tabs() {
  const signedIn = useSignedIn();
  const path = usePathname();
  const current =
    path === "/items/new" ? "add" : path === "/wishlist" ? "wishlist" : path === "/login" ? "login" : "collection";
  const mark = (tab: string) => (tab === current ? "page" : undefined);
  async function signOut() {
    await fetch("/api/logout", { method: "POST" });
    // A full load, so the server renders again with the new sign-in state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }
  return (
    <nav className="tabs" aria-label="Sections">
      <Link href="/" aria-current={mark("collection")}>
        Collection
      </Link>
      {signedIn ? (
        <>
          <Link href="/wishlist" aria-current={mark("wishlist")}>
            Wish list
          </Link>
          <Link href="/items/new" aria-current={mark("add")}>
            Add a game
          </Link>
          <button type="button" onClick={signOut}>
            Sign out
          </button>
        </>
      ) : (
        <Link href="/login" aria-current={mark("login")}>
          Sign in
        </Link>
      )}
    </nav>
  );
}
