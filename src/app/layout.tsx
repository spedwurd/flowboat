// The root layout wraps every page: font, page metadata, and iPad "Add to Home Screen" settings.
import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import "./globals.css";

// Atkinson Hyperlegible was designed by the Braille Institute for readers with low vision:
// letters like I/l/1 and O/0 are easy to tell apart. next/font serves it from our own site,
// so no request goes to Google when someone uses the app.
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  variable: "--font-atkinson",
  adjustFontFallback: false, // this font has no built-in fallback metrics; the system font is used while it loads
});

export const metadata: Metadata = {
  title: "Familiar — word practice from your own photos",
  description: "Word-finding practice for people with aphasia, built from their family's photos and voices.",
  applicationName: "Familiar",
  // Lets the app open full-screen when added to an iPad/iPhone home screen.
  appleWebApp: { capable: true, title: "Familiar", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fbf7f0",
  // We do NOT disable pinch-zoom: people with low vision need it.
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${atkinson.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
