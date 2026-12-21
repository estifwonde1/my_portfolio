import type { Metadata } from "next";
import { Cormorant_Garamond, Geist, Geist_Mono } from "next/font/google";
import { portfolioData } from "@/data/portfolio";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-serif-editorial",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://estifanos.dev";
const pageTitle = `${portfolioData.identity.name} — Latent Atelier & Systems`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: siteUrl,
  },
  title: pageTitle,
  description: portfolioData.identity.subheadline,
  keywords: [
    portfolioData.identity.name,
    "Full-Stack Engineer",
    "Backend Systems",
    "Distributed Systems",
    "AI Engineering",
    "LLM Systems",
    "RAG",
    "Next.js",
    "PostgreSQL",
  ],
  authors: [{ name: portfolioData.identity.name }],
  openGraph: {
    type: "website",
    url: siteUrl,
    title: pageTitle,
    description: portfolioData.identity.subheadline,
    siteName: `${portfolioData.identity.name} Portfolio`,
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: portfolioData.identity.subheadline,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${cormorantGaramond.variable} dark h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full bg-[var(--bg-canvas)] text-[var(--fg-primary)] font-sans selection:bg-[#e85a3c]/30 selection:text-[#f7e7dc]">
        {children}
      </body>
    </html>
  );
}
