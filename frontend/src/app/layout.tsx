import type { Metadata } from "next";
import { Shell } from "@/components/shell";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "SportBot · Dashboard deportivo",
    template: "%s · SportBot",
  },
  description:
    "Análisis deportivo, probabilidades transparentes y contexto. Plataforma local de fútbol.",
  icons: { icon: "/brand-symbol.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
