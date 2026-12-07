import type { Metadata, Viewport } from "next";
import { PerformanceProvider } from "@/lib/performance";
import BerkayWinOverlay from "@/components/BerkayWinOverlay";
import "./globals.css";

export const metadata: Metadata = {
  title: "12-E Sınıf Oyun Merkezi | 5 Oyun & Canlı Rekabet",
  description:
    "Block Blast, Satranç, 2D Bilardo, Solitaire ve Sudoku içeren gerçek zamanlı sınıf rekabet platformu.",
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
          {children}
          <BerkayWinOverlay />
        </PerformanceProvider>
      </body>
    </html>
  );
}
