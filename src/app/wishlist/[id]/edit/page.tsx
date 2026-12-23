"use client";

import { use, useEffect, useState } from "react";
import { PotatoLoader } from "@/components/PotatoLoader";
import { WishEditor } from "@/components/WishEditor";
import { api } from "@/lib/api-client";
import type { Wish } from "@/lib/types";

export default function EditWishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [wish, setWish] = useState<Wish | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.wish(id).then(setWish, (e: Error) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  return wish ? <WishEditor key={wish.id} wish={wish} /> : <PotatoLoader />;
}
