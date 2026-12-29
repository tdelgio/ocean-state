import { ImageResponse } from "next/og";
import { BRAND_COLORS } from "@/lib/brand-colors";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: BRAND_COLORS.iconBackground,
          color: BRAND_COLORS.iconForeground,
          display: "flex",
          height: "100%",
          justifyContent: "center",
          width: "100%",
        }}
      >
        <div
          style={{
            alignItems: "center",
            border: `6px solid ${BRAND_COLORS.iconForeground}`,
            borderRadius: "50%",
            display: "flex",
            flexDirection: "column",
            height: 116,
            justifyContent: "center",
            width: 116,
          }}
        >
          <div style={{ display: "flex", fontSize: 42, fontWeight: 700, letterSpacing: 0 }}>≈</div>
          <div style={{ display: "flex", fontSize: 42, fontWeight: 700, letterSpacing: 0, marginTop: -30 }}>≈</div>
        </div>
      </div>
    ),
    size,
  );
}
