import "./globals.css";

export const metadata = {
  title: "Los Pastichos de Emily | Pedidos para el Sábado",
  description: "Pasticho artesanal horneado de 600g por $5. Entregas los sábados a partir de la 1:00 PM.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}