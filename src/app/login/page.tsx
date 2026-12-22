"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

/** Only paths on this site, so a crafted link cannot send you elsewhere after signing in. */
function destination(next: string | null): string {
  if (!next) return "/";
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search : "/";
}

function Login() {
  const next = useSearchParams().get("next");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const token = String(new FormData(event.currentTarget).get("token"));
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (response.ok) return window.location.assign(destination(next));
      setError((await response.json().catch(() => null))?.error ?? "Sign-in failed");
    } catch {
      setError("Could not reach the server");
    }
    setBusy(false);
  }

  return (
    <div data-section="login">
      <div className="heading">
        <h1>Sign in</h1>
      </div>
      <form className="signin" method="post" onSubmit={submit}>
        <label>
          Access token
          <input name="token" type="password" autoComplete="current-password" required autoFocus />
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
