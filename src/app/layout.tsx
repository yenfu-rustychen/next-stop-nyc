import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://next-stop-nyc.vercel.app"),
  title: "Next Stop NYC",
  description: "Plan your NYC day, then go live. Real-time subway, weather and local tips decide what to do next.",
  applicationName: "Next Stop NYC",
  appleWebApp: { capable: true, title: "Next Stop", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-180.png" },
  openGraph: {
    title: "Next Stop NYC",
    description: "What should we do next? Plan your NYC day, then go live with the subway.",
    images: [{ url: "/art/og.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["/art/og.jpg"] },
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
      <body className="h-full">{children}</body>
    </html>
  );
}
