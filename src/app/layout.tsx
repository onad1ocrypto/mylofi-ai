import type { Metadata } from "next";
import { Chakra_Petch, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";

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
    "Adopt your own living 3D PBR Lofi Yeti Dynamic NFT on Sui, chat on any topic with eye-tracking & clay lip-sync, complete clock-verified daily quests, unlock 3D cosmetics, and pin AI memories permanently to Walrus.",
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
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
