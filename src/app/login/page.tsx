"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { destination } from "@/lib/destination";
import { VIEW_COOKIE } from "@/lib/view-mode";

function Login() {
  const next = useSearchParams().get("next");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const password = String(new FormData(event.currentTarget).get("password"));
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      // A full load, so the server renders again with the new sign-in state.
      if (response.ok) {
        // Signing in always starts in edit mode.
        document.cookie = `${VIEW_COOKIE}=; Path=/; Max-Age=0`;
        return window.location.assign(destination(next, window.location.origin));
      }
      setError((await response.json().catch(() => null))?.error ?? "Sign-in failed");
    } catch {
      setError("Could not reach the server");
    }
    setBusy(false);
  }

  return (
    <div data-section="login">
      <div className="heading">
        <h1 className="page-title">sign in</h1>
      </div>
      <form className="signin" method="post" onSubmit={submit}>
        {/* Gives password managers a name to save the password under. */}
        <input name="username" autoComplete="username" value="potatoverse" readOnly hidden />
        <label>
          Password
          {/* No autoFocus: a focused password field turns on macOS Secure Input, which blocks global hotkeys. */}
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button className="button" type="submit" disabled={busy}>
            Sign in
          </button>
        </div>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Login />
    </Suspense>
  );
}
