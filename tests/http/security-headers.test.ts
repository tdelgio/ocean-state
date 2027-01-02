import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";
import {
  buildContentSecurityPolicy,
  getSecurityHeaders,
  SECURITY_HEADER_SOURCE,
} from "../../src/lib/http/security-headers";

function headerMap(headers: { key: string; value: string }[]) {
  return Object.fromEntries(headers.map((header) => [header.key, header.value]));
}

describe("security headers", () => {
  it("sets the production browser protections on every path", async () => {
    const rules = await nextConfig.headers?.();
    expect(rules).toEqual([
      {
        source: SECURITY_HEADER_SOURCE,
        headers: getSecurityHeaders({ isDev: process.env.NODE_ENV === "development" }),
      },
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ]);

    const headers = headerMap(getSecurityHeaders({ isDev: false }));
    expect(headers["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains; preload");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Permissions-Policy"]).toContain("microphone=()");
    expect(headers["Permissions-Policy"]).toContain("geolocation=()");
    expect(headers["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(headers["Content-Security-Policy"]).toBe(buildContentSecurityPolicy({ isDev: false }));
  });

  it("allows the current fonts, inline theme bootstrap, and same-origin service worker", () => {
    const csp = buildContentSecurityPolicy({ isDev: false });

    expect(csp).toContain("style-src 'self' 'unsafe-inline' https://fonts.googleapis.com");
    expect(csp).toContain("font-src 'self' https://fonts.gstatic.com data:");
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("manifest-src 'self'");
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  it("keeps development eval and websocket allowances out of production", () => {
    const production = buildContentSecurityPolicy({ isDev: false });
    const development = buildContentSecurityPolicy({ isDev: true });

    expect(development).toContain("'unsafe-eval'");
    expect(development).toContain("connect-src 'self' ws: wss:");
    expect(production).not.toContain("ws:");
    expect(production).not.toContain("'unsafe-eval'");
  });
});
