"use client";

// Only decides what to show. The server checks every request itself.
import { createContext, useContext, type ReactNode } from "react";

const SignedIn = createContext(false);

export const useSignedIn = () => useContext(SignedIn);

export function AuthProvider({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  return <SignedIn.Provider value={signedIn}>{children}</SignedIn.Provider>;
}
