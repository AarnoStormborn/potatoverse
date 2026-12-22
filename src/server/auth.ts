// Single-user auth: one secret token from the environment. Browsers trade it for a signed
// cookie; API and MCP clients send it as `Authorization: Bearer <token>`.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "potatoverse_session";
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
const MIN_TOKEN_LENGTH = 16;

/** Null when unset or too short, in which case nothing can sign in. */
export function authToken(): string | null {
  const token = process.env.POTATOVERSE_AUTH_TOKEN?.trim();
  return token && token.length >= MIN_TOKEN_LENGTH ? token : null;
}

const digest = (value: string) => createHash("sha256").update(value).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export function isToken(candidate: string): boolean {
  const token = authToken();
  return token !== null && same(candidate, token);
}

const sign = (token: string, expires: string) => createHmac("sha256", token).update(`session:${expires}`).digest("base64url");

/** "expiry.signature". Changing the token signs everyone out. */
export function createSession(now = Date.now()): string {
  const token = authToken();
  if (!token) throw new Error("POTATOVERSE_AUTH_TOKEN is not set");
  const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expires}.${sign(token, expires)}`;
}

export function isSession(value: string, now = Date.now()): boolean {
  const token = authToken();
  const [expires, signature, extra] = value.split(".");
  if (!token || !expires || !signature || extra !== undefined) return false;
  return same(signature, sign(token, expires)) && Number(expires) > now / 1000;
}

export function bearer(request: Request): string | null {
  return /^Bearer\s+(\S+)\s*$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
}

export function isAuthenticated(request: Request): boolean {
  const token = bearer(request);
  if (token !== null) return isToken(token);
  const cookie = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return cookie !== undefined && isSession(cookie.slice(SESSION_COOKIE.length + 1));
}
