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
          background: "#e6dccd",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#5f4f43",
          fontStyle: "italic",
          fontFamily: "Georgia, serif",
          fontSize: 120,
        }}
      >
        C
      </div>
    ),
    { ...size },
  );
}
