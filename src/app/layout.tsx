import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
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

// Google Tag Manager (GA runs through it). The container is set up in GTM: page views for the in-app tab switches
// (/3d, /live, /plan change the URL with history.pushState) need a History Change trigger there.
const GTM_ID = "GTM-P9MNRGPK";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        {/* the standard GTM loader: queue the gtm.start event, then fetch the container; gtag() is kept for direct GA calls */}
        <Script id="gtm" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());
(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
        </Script>
      </head>
      <body className="h-full">
        {/* GTM's fallback for browsers with JavaScript off */}
        <noscript>
          <iframe src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} title="Google Tag Manager" />
        </noscript>
        {children}
        {/* JSON-LD for search and AI answers: the web app, the site, the FAQ */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd()) }} />
      </body>
    </html>
  );
}
