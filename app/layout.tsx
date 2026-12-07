import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Touge HTML",
  description: "A top-down 2D time attack game. Unofficial fan project.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
