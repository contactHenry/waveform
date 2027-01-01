import type { Metadata } from "next";
import { DM_Sans, DM_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AccountProvider } from "@/components/app/account-provider";
import "./globals.css";

const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const dmMono = DM_Mono({ variable: "--font-dm-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "WaveForm — turn audio into clips people stop for", template: "%s · WaveForm" },
  description: "Trim your audio, style the waveform and captions, and export MP4 audiograms for TikTok, Reels and Shorts — right in your browser.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${dmSans.variable} ${dmMono.variable} antialiased`}>
        <TooltipProvider delayDuration={200}><AccountProvider>{children}</AccountProvider></TooltipProvider>
      </body>
    </html>
  );
}
