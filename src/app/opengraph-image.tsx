import { ImageResponse } from "next/og";

export const alt = "No Filters: party game, dillo come viene";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 76px",
          color: "#f7f7fb",
          background: "linear-gradient(135deg, #0b0b12 0%, #171321 62%, #26101c 100%)",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 64, fontWeight: 900, fontStyle: "italic" }}>
          N🚫 <span style={{ color: "#ff477e", marginLeft: 18 }}>FILTERS</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ color: "#ff477e", fontSize: 24, fontWeight: 800, letterSpacing: 7 }}>
            PARTY GAME · 3–8 GIOCATORI
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 58, fontWeight: 800, lineHeight: 1.15 }}>
            Dillo come viene.
            <br />
            Il gruppo decide.
          </div>
          <div style={{ color: "#c5c2cf", fontSize: 27 }}>
            Crea una stanza, invita gli amici e gioca.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 22 }}>
          <span style={{ color: "#c5c2cf" }}>NO FILTERS</span>
          <span style={{ color: "#ff477e", fontWeight: 700 }}>GIOCA ONLINE</span>
        </div>
      </div>
    ),
    size,
  );
}
