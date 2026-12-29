import { publicOrigin } from "@/lib/site";
import type { Metadata, Viewport } from "next";
import { Anton, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { Providers } from "@/components/Providers";
import "./globals.css";
import "./cinema.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });


const poster = Anton({ subsets: ["latin"], weight: "400", variable: "--font-poster" });

export const metadata: Metadata = {
  metadataBase: new URL(publicOrigin()),
  title: { default: "Film Picker: find a movie to watch tonight", template: "%s | Film Picker" },
  description: "Find movies by genre, mood, language, runtime and rating, or describe what you want in a sentence. Data from TMDB.",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/apple-icon.png" },
  applicationName: "Film Picker",
  verification: { other: { "msvalidate.01": "7B4F97188BC612DFA1090626211CD20F" } },
  robots: { index: true, follow: true, "max-image-preview": "large" },
};
export const viewport: Viewport = { themeColor: "#0b0c0f", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${poster.variable}`}>
      <body>
        <link rel="preconnect" href="https://image.tmdb.org" />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-md focus:bg-accent focus:text-ink focus:px-4 focus:py-2">Skip to content</a>
        <Providers>
          <Navbar />
          <main id="main">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
