"use client";

// Only decides what to show. The server checks every request itself.
import { createContext, useContext, useState, type ReactNode } from "react";
import { VIEW_COOKIE } from "@/lib/view-mode";

const Auth = createContext({ signedIn: false, viewOnly: false, setViewOnly: (_on: boolean) => {} });

export const useAuth = () => useContext(Auth);

/** Whether to show the controls for changing things. */
export function useCanEdit() {
  const { signedIn, viewOnly } = useAuth();
  return signedIn && !viewOnly;
}

export function AuthProvider({
  signedIn,
  initialViewOnly,
  children,
}: {
  signedIn: boolean;
  initialViewOnly: boolean;
  children: ReactNode;
}) {
  const [viewOnly, setState] = useState(initialViewOnly);
  function setViewOnly(on: boolean) {
    // A cookie, so the server renders the chosen mode and nothing flashes on load.
    document.cookie = `${VIEW_COOKIE}=${on ? "1" : ""}; Path=/; SameSite=Lax; Max-Age=${on ? 31536000 : 0}`;
    setState(on);
  }
  return <Auth.Provider value={{ signedIn, viewOnly, setViewOnly }}>{children}</Auth.Provider>;
}
