import type { Metadata, Viewport } from "next";
import { PerformanceProvider } from "@/lib/performance";
import { ChristmasThemeProvider } from "@/lib/christmasTheme";
import BerkayWinOverlay from "@/components/BerkayWinOverlay";
import "./globals.css";

export const metadata: Metadata = {
  title: "12-E Game Studio | Oyun Merkezi",
  description:
    "Mobil, tablet ve bilgisayar uyumlu oyun kütüphanesi, canlı sıralama ve oyuncu profilleri.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "12-E Oyun",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0a0b0f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <PerformanceProvider>
          <ChristmasThemeProvider>
            {children}
            <BerkayWinOverlay />
          </ChristmasThemeProvider>
        </PerformanceProvider>
      </body>
    </html>
  );
}
