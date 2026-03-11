import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #1d1d22 0%, #111115 100%)",
          color: "#0e9f8a",
          fontSize: 200,
          fontWeight: 800
        }}
      >
        LM
      </div>
    ),
    { ...size }
  );
}
