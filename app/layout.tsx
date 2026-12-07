import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Teaching Arc", description: "Plan a church's year of teaching as one connected plan." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
