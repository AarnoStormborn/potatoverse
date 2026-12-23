// Small choices remembered by the browser, readable while rendering.
import { useSyncExternalStore } from "react";

const CHANGED = "potatoverse:stored";

function subscribe(update: () => void) {
  window.addEventListener(CHANGED, update);
  return () => window.removeEventListener(CHANGED, update);
}

type Area = "localStorage" | "sessionStorage";

export function store(area: Area, key: string, value: string) {
  try {
    window[area].setItem(key, value);
  } catch {
    // Storage can be blocked; the choice then lasts only until the page changes.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function useStored(area: Area, key: string): string {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window[area].getItem(key) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
}
