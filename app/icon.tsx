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
          background: "#e6dccd",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#5f4f43",
          fontStyle: "italic",
          fontFamily: "Georgia, serif",
          fontSize: 320,
        }}
      >
        C
      </div>
    ),
    { ...size },
  );
}
