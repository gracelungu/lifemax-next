import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#050505",
          color: "#0e9f8a",
          fontSize: 72,
          fontWeight: 800,
          borderRadius: 24,
          border: "2px solid rgba(255,255,255,0.12)"
        }}
      >
        LM
      </div>
    ),
    { ...size }
  );
}
