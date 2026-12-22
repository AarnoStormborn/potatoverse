/** Where to go after sign-in: only this site, so a crafted link cannot send you elsewhere. */
export function destination(next: string | null, origin: string): string {
  if (!next) return "/";
  try {
    const url = new URL(next, origin);
    // The full URL, not the path: a path such as "//evil.example" would name another host.
    return url.origin === origin ? url.href : `${origin}/`;
  } catch {
    return `${origin}/`;
  }
}
