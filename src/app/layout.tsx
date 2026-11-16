import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { NAME, PAGES, SITE, jsonLd } from "@/lib/seo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: PAGES.home.title, template: "%s" },
  description: PAGES.home.description,
  applicationName: NAME,
  keywords: ["NYC trip planner", "New York day planner", "live subway times", "NYC bus tracker", "NYC Ferry", "things to do in NYC", "NYC 3D map", "NYC street cams"],
  // plain black status bar (our header is black anyway): with "black-translucent", iOS home-screen apps
  // get a window ~59pt short of the screen bottom, leaving a gap under the buttons
  appleWebApp: { capable: true, title: "Next Stop", statusBarStyle: "black" },
  icons: { apple: "/icons/apple-180.png" },
  openGraph: { siteName: NAME, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#111111",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="h-full">
        {children}
        {/* JSON-LD for search and AI answers: the web app, the site, the FAQ */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd()) }} />
      </body>
    </html>
  );
}
