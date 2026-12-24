import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SiteAudit Pro — Website health, made clear",
  description: "Organize your websites and track their audit history with SiteAudit Pro.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
