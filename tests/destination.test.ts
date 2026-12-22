import { describe, expect, it } from "vitest";
import { destination } from "@/lib/destination";

const ORIGIN = "http://localhost:3000";

describe("destination after sign-in", () => {
  it("keeps paths on this site", () => {
    expect(new URL(destination("/items/3?a=1", ORIGIN), ORIGIN).href).toBe(`${ORIGIN}/items/3?a=1`);
  });
  it("never leaves this site", () => {
    for (const next of ["/.//evil.example/", "//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "http://[", null]) {
      expect(new URL(destination(next, ORIGIN), ORIGIN).origin, String(next)).toBe(ORIGIN);
    }
  });
});
