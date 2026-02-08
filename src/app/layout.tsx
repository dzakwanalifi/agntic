import type { Metadata } from "next";
// Triggering re-build for fonts
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { GeistPixelSquare } from "geist/font/pixel";

import "./globals.css";

export const metadata: Metadata = {
  title: "Agntic — Agentic ML for Everyone",
  description:
    "Train custom machine learning models from video without manual labeling. Powered by Gemini 3 Flash and Autonomous AI Agents.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${GeistSans.variable} ${GeistMono.variable} ${GeistPixelSquare.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
