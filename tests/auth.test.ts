import { beforeAll, describe, expect, it } from "vitest";
import { isPublicRead } from "@/server/access";
import { createSession, isAuthenticated, isSession, isPassword, SESSION_COOKIE, SESSION_SECONDS } from "@/server/auth";

const PASSWORD = "__TEST_VALUE__0123456789abcdef";
const request = (headers: Record<string, string>) => new Request("http://localhost/api/items", { headers });

describe("auth", () => {
  beforeAll(() => {
    process.env.POTATOVERSE_PASSWORD = PASSWORD;
  });
  it("accepts the password as a bearer header or a signed session cookie", () => {
    expect(isAuthenticated(request({ authorization: `Bearer ${PASSWORD}` }))).toBe(true);
    expect(isAuthenticated(request({ cookie: `a=1; ${SESSION_COOKIE}=${createSession()}` }))).toBe(true);
  });
  it("rejects missing, wrong, forged and expired credentials", () => {
    expect(isAuthenticated(request({}))).toBe(false);
    expect(isPassword("wrong")).toBe(false);
    expect(isAuthenticated(request({ cookie: `${SESSION_COOKIE}=${PASSWORD}` }))).toBe(false);
    const [expires, signature] = createSession().split(".");
    expect(isSession(`${Number(expires) + 1}.${signature}`)).toBe(false);
    expect(isSession(createSession(Date.now() - (SESSION_SECONDS + 1) * 1000))).toBe(false);
  });
  it("accepts a password with spaces as a bearer header", () => {
    process.env.POTATOVERSE_PASSWORD = "__TEST_VALUE__ with spaces";
    expect(isAuthenticated(request({ authorization: "Bearer __TEST_VALUE__ with spaces" }))).toBe(true);
    process.env.POTATOVERSE_PASSWORD = PASSWORD;
  });
  it("allows nothing when the password is unset or short", () => {
    const session = createSession();
    for (const value of ["", "short"]) {
      process.env.POTATOVERSE_PASSWORD = value;
      expect(isPassword(value)).toBe(false);
      expect(isSession(session)).toBe(false);
    }
  });
});

describe("public access", () => {
  it("allows reading the collection", () => {
    for (const path of ["/", "/items/3", "/api/items", "/api/items/3", "/api/items/3/notes", "/api/filters", "/api/uploads/ab-1.png"]) {
      expect(isPublicRead("GET", path), path).toBe(true);
    }
  });
  it("allows no writes, and keeps the wish list, editing and MCP private", () => {
    for (const method of ["POST", "PATCH", "PUT", "DELETE", "OPTIONS"]) {
      expect(isPublicRead(method, "/api/items/3"), method).toBe(false);
    }
    for (const path of ["/wishlist", "/items/new", "/items/3/edit", "/api/wishlist", "/api/wishlist/1", "/api/mcp", "/api/logout", "/api/items/3/other"]) {
      expect(isPublicRead("GET", path), path).toBe(false);
    }
  });
});
