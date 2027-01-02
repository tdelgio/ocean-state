import type { NextConfig } from "next";

import { getSecurityHeaders, SECURITY_HEADER_SOURCE } from "./src/lib/http/security-headers";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: SECURITY_HEADER_SOURCE,
        headers: getSecurityHeaders(),
      },
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
