"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconButton } from "@/components/IconButton";
import { api } from "@/lib/api-client";

/** Puts an owned game back on the wish list. */
export function SendBack({ id, title }: { id: number; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    if (!confirm(`Send "${title}" back to the wish list?`)) return;
    setBusy(true);
    setError("");
    try {
      await api.sendToWishlist(id);
      router.push("/wishlist");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <IconButton icon="uturn" label="Send back to the wish list" disabled={busy} onClick={send} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
