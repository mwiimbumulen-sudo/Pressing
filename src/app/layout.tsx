import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppProvider from "@/components/AppProvider";
import Player from "@/components/Player";
import { Footer, Nav } from "@/components/Chrome";
import Reveal from "@/components/Reveal";
import { currentUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { viewerCurrency } from "@/lib/currency-server";

export const metadata: Metadata = {
  metadataBase: new URL(config.appUrl),
  title: { default: "Pressing — Own the music you love", template: "%s · Pressing" },
  description: "Buy albums, singles and exclusive editions directly from independent artists. Lossless downloads, bonus material, and 90% of every sale goes to the artist.",
  openGraph: { type: "website", siteName: "Pressing" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Pressing", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0c0b0a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const currency = await viewerCurrency();
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap" />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <AppProvider currency={currency}>
          <Nav user={user ? { name: user.name, role: user.role } : null} />
          <main id="main">{children}</main>
          <Footer />
          <Player />
          <Reveal />
        </AppProvider>
      </body>
    </html>
  );
}
