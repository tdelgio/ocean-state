import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../src");
const ALLOWED = new Set([
  path.resolve(ROOT, "app/globals.css"),
  path.resolve(ROOT, "lib/brand-colors.ts"),
]);
const COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("design tokens", () => {
  it("keeps hardcoded colors out of components and pages", () => {
    const offenders = walk(ROOT)
      .filter((file) => /\.(css|tsx|ts)$/.test(file) && !ALLOWED.has(file))
      .flatMap((file) => {
        const matches = readFileSync(file, "utf8").match(COLOR) ?? [];
        return matches.length ? [`${path.relative(ROOT, file)}: ${matches.join(", ")}`] : [];
      });

    expect(offenders).toEqual([]);
  });
});
