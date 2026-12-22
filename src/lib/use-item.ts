"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api-client";
import type { ItemDetail } from "./types";

export function useItem(id: string) {
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [failure, setFailure] = useState({ id: "", message: "" });

  const reload = useCallback(async () => {
    setItem(await api.get(encodeURIComponent(id)));
  }, [id]);

  useEffect(() => {
    api.get(encodeURIComponent(id)).then(setItem, (e: Error) => setFailure({ id, message: e.message }));
  }, [id]);

  // Never show the previous item while the next one loads.
  const error = failure.id === id ? failure.message : "";
  return { item: item && String(item.id) === id ? item : null, error, reload };
}
