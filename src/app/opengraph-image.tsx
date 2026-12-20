import { ImageResponse } from "next/og";
import { portfolioData } from "@/data/portfolio";

export const alt = `${portfolioData.identity.name} — ${portfolioData.identity.role}`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  const { identity, heroMetrics } = portfolioData;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "radial-gradient(circle at 82% 24%, rgba(232, 90, 60, 0.28) 0%, rgba(17, 13, 15, 0) 48%), radial-gradient(circle at 18% 85%, rgba(228, 178, 105, 0.16) 0%, rgba(17, 13, 15, 0) 45%), #110d0f",
          color: "#f4ede2",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(228, 178, 105, 0.38)",
              background: "rgba(232, 90, 60, 0.14)",
              color: "#f4c88c",
              fontSize: "18px",
              letterSpacing: "0.14em",
            }}
          >
            <div
              style={{
                width: "10px",
                height: "10px",
                borderRadius: "999px",
                background: "#e85a3c",
              }}
            />
            <span>LATENT ATELIER // {identity.handle.toUpperCase()}</span>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "18px",
              color: "#b2a395",
              letterSpacing: "0.08em",
            }}
          >
            {identity.email}
          </div>
        </div>

        {/* Main headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            maxWidth: "980px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "66px",
              fontWeight: 700,
              lineHeight: 1.06,
              letterSpacing: "-0.02em",
              color: "#f7f0e6",
            }}
          >
            {identity.name} — Backend & AI Systems
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "26px",
              lineHeight: 1.4,
              color: "#cbbcae",
            }}
          >
            {identity.headline}
          </div>
        </div>

        {/* Telemetry strip */}
        <div
          style={{
            display: "flex",
            gap: "18px",
            width: "100%",
          }}
        >
          {heroMetrics.map((metric) => (
            <div
              key={metric.label}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                padding: "16px 20px",
                borderRadius: "16px",
                border: "1px solid rgba(244, 237, 226, 0.16)",
                background: "rgba(24, 18, 21, 0.86)",
              }}
            >
              <span
                style={{
                  fontSize: "13px",
                  letterSpacing: "0.1em",
                  color: "#b2a395",
                }}
              >
                {metric.label}
              </span>
              <span
                style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#e85a3c",
                }}
              >
                {metric.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
