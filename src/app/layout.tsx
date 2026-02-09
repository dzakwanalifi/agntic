import type { Metadata } from "next";
// Triggering re-build for fonts
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import "./globals.css";

export const metadata: Metadata = {
  title: "Agntic — Agentic ML for Everyone",
  description:
    "Train custom machine learning models from video without manual labeling. Powered by Gemini 3 Flash and Autonomous AI Agents.",
    icons: {
        icon: "/favicon.png",
        apple: "/favicon.png",
    },
    openGraph: {
        title: "Agntic — Agentic ML for Everyone",
        description: "Zero-Click ML Training with Agentic Vision",
        url: "https://agntic.vercel.app",
        siteName: "Agntic",
        images: [
            {
                url: "/og.png",
                width: 1200,
                height: 630,
            },
        ],
        locale: "en_US",
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "Agntic — Agentic ML for Everyone",
        description: "Zero-Click ML Training with Agentic Vision",
        images: ["/og.png"],
    },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
