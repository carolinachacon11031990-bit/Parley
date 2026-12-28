import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OVER 3.5 RADAR | Football Goals Intelligence",
  description: "Daily football fixtures and historical 4+ goals trend analysis.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
