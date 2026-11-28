import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BoliKhata — Voice-First Kirana Ledger & Inventory Copilot",
  description:
    "Hands-free multilingual Hinglish voice ledger, live inventory tracker, and instant WhatsApp + UPI payment copilot for Indian kirana stores.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
