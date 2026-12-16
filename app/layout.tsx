import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://pastichos-emily.vercel.app"),
  title: "Los Pastichos de Emily | Pedidos para el Sábado",
  description:
    "Pasticho artesanal horneado de 600g por $5. Entregas los sábados a partir de la 1:00 PM.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}