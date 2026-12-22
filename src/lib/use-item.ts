"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api-client";
import type { ItemDetail } from "./types";

export function useItem(id: string) {
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setItem(await api.get(encodeURIComponent(id)));
  }, [id]);

  useEffect(() => {
    setError("");
    reload().catch((e: Error) => setError(e.message));
  }, [reload]);

  // Never show the previous item while the next one loads.
  return { item: item && String(item.id) === id ? item : null, error, reload };
}
