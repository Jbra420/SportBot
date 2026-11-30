import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter, Unbounded } from "next/font/google";
import { Shell } from "@/components/shell";
import "./globals.css";

// Self-hosted at build time by Next (no runtime requests to Google).
const unbounded = Unbounded({
  subsets: ["latin"],
  weight: ["300", "500", "700"],
  variable: "--font-unbounded",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "SportBot · La forma, en espectro",
    template: "%s · SportBot",
  },
  description:
    "Análisis de fútbol: forma reciente, duelos directos y lecturas verificadas. Plataforma local.",
  icons: { icon: "/brand-symbol.svg" },
};
export const viewport: Viewport = { themeColor: "#07060f" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${unbounded.variable} ${inter.variable} ${plexMono.variable}`}
    >
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
