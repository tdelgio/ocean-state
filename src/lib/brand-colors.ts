/**
 * Literal colors required outside CSS: viewport themeColor, the web manifest,
 * generated icons, and the pre-CSS background in layout.tsx.
 * The in-app palette lives in src/app/globals.css.
 */
export const BRAND_COLORS = {
  theme: "#173844",
  backgroundLight: "#f7fcfd",
  iconBackground: "#082838",
  iconForeground: "#8ce8ed",
} as const;
