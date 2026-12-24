import type { MetadataRoute } from "next";
import { portfolioData } from "@/data/portfolio";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${portfolioData.identity.name} — Latent Atelier & Systems`,
    short_name: portfolioData.identity.name,
    description: portfolioData.identity.subheadline,
    start_url: "/",
    display: "standalone",
    background_color: "#110d0f",
    theme_color: "#110d0f",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
