import { ImageResponse } from "next/og";
import { SITE_META } from "@/data/portfolio";

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "68px 76px", background: "#0f0f10", color: "#f2efe9", fontFamily: "Arial, sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, color: "#c9c2b6", fontSize: 20, letterSpacing: 5, textTransform: "uppercase" }}>
          <span style={{ width: 38, height: 1, background: "#5b5b5e" }} /> Avika Pandey
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 74, fontWeight: 500, letterSpacing: -3, lineHeight: 1.05 }}>Developer Portfolio</div>
          <div style={{ color: "#c9c2b6", fontSize: 27 }}>{SITE_META.role}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#9b9b9e", fontSize: 17, letterSpacing: 2 }}>
          <span>SELECTED WORK · ABOUT · CONTACT</span><span>KANPUR, INDIA</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
