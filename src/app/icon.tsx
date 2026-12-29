import { ImageResponse } from "next/og";
import { BRAND_COLORS } from "@/lib/brand-colors";

export const size = {
  width: 512,
  height: 512,
};

export const contentType = "image/png";

export default function Icon() {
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
            border: `16px solid ${BRAND_COLORS.iconForeground}`,
            borderRadius: "50%",
            display: "flex",
            flexDirection: "column",
            height: 330,
            justifyContent: "center",
            width: 330,
          }}
        >
          <div style={{ display: "flex", fontSize: 112, fontWeight: 700, letterSpacing: 0 }}>≈</div>
          <div style={{ display: "flex", fontSize: 112, fontWeight: 700, letterSpacing: 0, marginTop: -76 }}>≈</div>
        </div>
      </div>
    ),
    size,
  );
}
