// Single-user auth: one password from the environment. Browsers trade it for a signed
// cookie; API and MCP clients send it as `Authorization: Bearer <password>`.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "potatoverse_session";
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
const MIN_PASSWORD_LENGTH = 8;

/** Null when unset or too short, in which case nothing can sign in. */
export function password(): string | null {
  const value = process.env.POTATOVERSE_PASSWORD?.trim();
  return value && value.length >= MIN_PASSWORD_LENGTH ? value : null;
}

const digest = (value: string) => createHash("sha256").update(value).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export function isPassword(candidate: string): boolean {
  const secret = password();
  return secret !== null && same(candidate, secret);
}

const sign = (secret: string, expires: string) => createHmac("sha256", secret).update(`session:${expires}`).digest("base64url");

/** "expiry.signature". Changing the password signs everyone out. */
export function createSession(now = Date.now()): string {
  const secret = password();
  if (!secret) throw new Error("POTATOVERSE_PASSWORD is not set");
  const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expires}.${sign(secret, expires)}`;
}

export function isSession(value: string, now = Date.now()): boolean {
  const secret = password();
  const [expires, signature, extra] = value.split(".");
  if (!secret || !expires || !signature || extra !== undefined) return false;
  return same(signature, sign(secret, expires)) && Number(expires) > now / 1000;
}

export function bearer(request: Request): string | null {
  return /^Bearer\s+(\S.*?)\s*$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
}

export function isAuthenticated(request: Request): boolean {
  const sent = bearer(request);
  if (sent !== null) return isPassword(sent);
  const cookie = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return cookie !== undefined && isSession(cookie.slice(SESSION_COOKIE.length + 1));
}
