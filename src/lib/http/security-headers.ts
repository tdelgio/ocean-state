export type SecurityHeader = {
  key: string;
  value: string;
};

export const SECURITY_HEADER_SOURCE = "/(.*)";

const GOOGLE_FONTS_STYLESHEET_ORIGIN = "https://fonts.googleapis.com";
const GOOGLE_FONTS_FILE_ORIGIN = "https://fonts.gstatic.com";

export function buildContentSecurityPolicy(options: { isDev?: boolean } = {}) {
  const isDev = options.isDev ?? process.env.NODE_ENV === "development";
  const scriptSrc = ["'self'", "'unsafe-inline'", isDev ? "'unsafe-eval'" : null].filter(Boolean).join(" ");
  const connectSrc = ["'self'", isDev ? "ws:" : null, isDev ? "wss:" : null].filter(Boolean).join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    `style-src 'self' 'unsafe-inline' ${GOOGLE_FONTS_STYLESHEET_ORIGIN}`,
    `font-src 'self' ${GOOGLE_FONTS_FILE_ORIGIN} data:`,
    "img-src 'self' data: blob:",
    `connect-src ${connectSrc}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function getSecurityHeaders(options: { isDev?: boolean } = {}): SecurityHeader[] {
  return [
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy(options) },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
}
