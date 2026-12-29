import type { MetadataRoute } from "next";
import { BRAND_COLORS } from "@/lib/brand-colors";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ocean State",
    short_name: "Ocean State",
    description:
      "Live ocean-state observations for Maui: wind, bump energy, channels, harbors, cameras, tide, rain, and marine conditions.",
    start_url: "/home?shore=north",
    display: "standalone",
    background_color: BRAND_COLORS.theme,
    theme_color: BRAND_COLORS.theme,
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
