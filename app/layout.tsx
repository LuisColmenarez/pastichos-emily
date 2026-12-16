import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://pastichos-emily.vercel.app"),
  title: "Los Pastichos de Emily | Pedidos para el Sábado",
  description:
    "Pasticho artesanal horneado de 600g por $5. Full carne, salsa bechamel casera y queso gratinado. Entregas los sábados desde la 1:00 PM.",
  openGraph: {
    title: "Los Pastichos de Emily | Pedidos para el Sábado",
    description:
      "Pasticho artesanal horneado de +600g por $5. Entregas los sábados a partir de la 1:00 PM.",
    url: "/",
    siteName: "Los Pastichos de Emily",
    locale: "es_VE",
    type: "website",
    images: [
      {
        url: "/og-emily.jpeg",
        width: 1200,
        height: 630,
        alt: "Los Pastichos de Emily",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Los Pastichos de Emily | Pedidos para el Sábado",
    description:
      "Pasticho artesanal horneado de +600g por $5. Entregas los sábados a partir de la 1:00 PM.",
    images: ["/og-emily.jpeg"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}