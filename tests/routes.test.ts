import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Each route checks access itself, so a route that skips the check would be open to anyone.
const root = path.join(import.meta.dirname, "../src/app/api");
const routes = (readdirSync(root, { recursive: true }) as string[]).filter((file) => file.endsWith("route.ts"));

describe("API routes", () => {
  it.each(routes.filter((file) => !file.startsWith("mcp")))("%s checks access through handle()", (file) => {
    const source = readFileSync(path.join(root, file), "utf8");
    const exports = source.match(/^export (?!const dynamic\b).*$/gm) ?? [];
    expect(exports.length).toBeGreaterThan(0);
    for (const line of exports) expect(line).toMatch(/^export const (GET|POST|PUT|PATCH|DELETE) = handle(<\w+>)?\(/);
  });
  it("MCP requires the password", () => {
    expect(readFileSync(path.join(root, "mcp/route.ts"), "utf8")).toMatch(/withMcpAuth\([\s\S]*required: true/);
  });
});
