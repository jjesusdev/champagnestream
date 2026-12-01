import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: true,
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  title: {
    default: "watched — Movies, Shows, Anime, Live TV",
    template: "%s · watched",
  },
  description: "Movies, Shows, Anime, Live TV ready to be watched",
  keywords: ["movies", "tv shows", "anime", "live tv", "streaming", "iptv"],
  authors: [{ name: "watched" }],
  creator: "watched",
  publisher: "watched",
  robots: "index, follow",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://watched.cx",
    siteName: "watched",
    title: "watched — Movies, Shows, Anime, Live TV",
    description: "Movies, Shows, Anime, Live TV ready to be watched",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "watched",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "watched",
    description: "Movies, Shows, Anime, Live TV ready to be watched",
    images: ["/og-image.png"],
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#ff4a55",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <head>
        <link rel="preconnect" href="https://image.tmdb.org" />
        <link rel="dns-prefetch" href="https://image.tmdb.org" />
      </head>
      <body className="bg-background text-foreground min-h-screen flex flex-col">
        <Providers>
          <Header />
          <main className="flex-1 pt-16">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}