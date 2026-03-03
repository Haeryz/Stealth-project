import type { Metadata } from "next";
import { Bebas_Neue, Chakra_Petch } from "next/font/google";
import "./globals.css";

const displayFont = Bebas_Neue({
  variable: "--font-display",
  weight: "400",
  subsets: ["latin"],
});

const bodyFont = Chakra_Petch({
  variable: "--font-body",
  weight: ["300", "400", "500", "600"],
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://stealth-war.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Stealth GEOINT Grid",
  description:
    "X-only real-time war and geopolitics command center with dynamic topic extraction, map heat overlays, and resilience telemetry.",
  openGraph: {
    title: "Stealth GEOINT Grid",
    description:
      "X-only real-time war and geopolitics command center with dynamic topic extraction and tactical map overlays.",
    type: "website",
    images: [
      {
        url: "/social-preview.svg",
        width: 1200,
        height: 630,
        alt: "Stealth GEOINT Grid Social Preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Stealth GEOINT Grid",
    description:
      "X-only real-time war and geopolitics command center with dynamic topic extraction and tactical map overlays.",
    images: ["/social-preview.svg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${displayFont.variable} ${bodyFont.variable}`}>{children}</body>
    </html>
  );
}
