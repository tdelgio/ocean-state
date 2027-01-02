import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(path.resolve(__dirname, "../../public/sw.js"), "utf8");

describe("service worker cache policy", () => {
  it("keeps push handling and skips API and service worker requests", () => {
    expect(source).toContain('addEventListener("push"');
    expect(source).toContain('addEventListener("notificationclick"');
    expect(source).toContain('url.pathname.startsWith("/api/")');
    expect(source).toContain('url.pathname === "/sw.js"');
    expect(source).toContain("/_next/static/");
    expect(source).toContain("PAGE_MAX_AGE_MS");
    expect(source).toContain("NETWORK_TIMEOUT_MS");
    expect(source).toContain("ocean-state-unregister");
    expect(source).toContain('url.searchParams.get("sw") === "off"');
  });
});
