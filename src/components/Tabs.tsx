"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Tabs() {
  const path = usePathname();
  const current = path === "/items/new" ? "add" : path === "/wishlist" ? "wishlist" : "collection";
  const mark = (tab: string) => (tab === current ? "page" : undefined);
  if (path === "/login") return null;
  async function signOut() {
    await fetch("/api/logout", { method: "POST" });
    window.location.assign("/login");
  }
  return (
    <nav className="tabs" aria-label="Sections">
      <Link href="/" aria-current={mark("collection")}>
        Collection
      </Link>
      <Link href="/wishlist" aria-current={mark("wishlist")}>
        Wish list
      </Link>
      <Link href="/items/new" aria-current={mark("add")}>
        Add a game
      </Link>
      <button type="button" onClick={signOut}>
        Sign out
      </button>
    </nav>
  );
}
