import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LifeMaxing",
  description: "A personal operating system for goals, actions, and weekly review."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
