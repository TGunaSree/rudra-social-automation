import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PrismSocial AI — Content, Approval & Publishing Automation",
  description:
    "AI-Powered Social Media Content Generation, Claim Validation, Approval Workflow & BullMQ Publishing Platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-fuchsia-200 selection:text-fuchsia-950">
        {children}
      </body>
    </html>
  );
}
