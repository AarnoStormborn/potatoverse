"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconButton } from "@/components/IconButton";
import { api } from "@/lib/api-client";
import type { ItemDetail } from "@/lib/types";

/** The titles of every expansion and variant under a game, at any depth. */
async function family(game: ItemDetail): Promise<string[]> {
  const titles: string[] = [];
  for (const child of game.children) titles.push(child.title, ...(await family(await api.get(child.id))));
  return titles;
}

/** Moves an owned game, with whatever belongs to it, to the wish list. */
export function SendBack({ item }: { item: ItemDetail }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    setBusy(true);
    setError("");
    try {
      const attached = await family(item);
      const reminder = `The game you are moving has these expansions and variants:\n\n${attached.join("\n")}\n\nThey will move to the wish list with it.`;
      if (attached.length && !confirm(reminder)) return setBusy(false);
      await api.sendToWishlist(item.id);
      router.push("/wishlist");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <IconButton icon="uturn" label="Move to the wish list" disabled={busy} onClick={send} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
