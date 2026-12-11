import type { Metadata, Viewport } from "next";
import { PerformanceProvider } from "@/lib/performance";
import { ChristmasThemeProvider } from "@/lib/christmasTheme";
import BerkayWinOverlay from "@/components/BerkayWinOverlay";
import "./globals.css";

export const metadata: Metadata = {
  title: "12-E Sınıf Oyun Merkezi | 34 Oyun & Canlı Rekabet",
  description:
    "Mobil, tablet ve bilgisayar uyumlu 34 oyunluk gerçek zamanlı sınıf rekabet, puzzle ve liderlik platformu.",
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
  themeColor: "#070917",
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
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Fredoka:wght@500;600;700&family=Nunito:wght@600;700;800;900&display=swap"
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
