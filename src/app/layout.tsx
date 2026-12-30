import type { Metadata } from "next";
import { Chakra_Petch, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Analytics } from "@vercel/analytics/next";

const displayFont = Chakra_Petch({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "MyLofi AI — Living 3D AI Yeti Companion on Sui & Walrus",
  description:
    "Adopt your own living 3D Lofi Yeti Dynamic NFT on Sui, chat about the Sui ecosystem ($LOFI, memecoins, DeFi, Move & Walrus) with neural voice & lip-sync, complete clock-verified daily quests, and unlock 3D cosmetics.",
  icons: { icon: "/logo.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable} dark`}
    >
      <body className="arctic-chassis antialiased selection:bg-sky-400/30 selection:text-sky-100">
        <div className="alpine-bg-layer" aria-hidden="true" />
        <div className="alpine-bg-veil" aria-hidden="true" />
        <div className="relative z-10 min-h-screen">
          <Providers>{children}</Providers>
        </div>
        <Analytics />
      </body>
    </html>
  );
}
