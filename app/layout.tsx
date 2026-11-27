import type { Metadata } from "next";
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
  title: "MABA 18+ — Adults Only Videos",
  description:
    "Adults only (18+). Search and watch videos from Eporner — free, no account needed. All videos are hosted by their original platforms.",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Video host se connection pehle se tayyar — player tez load ho. */}
        <link rel="preconnect" href="https://www.eporner.com" />
        <link rel="preconnect" href="https://static-ca-cdn.eporner.com" />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
