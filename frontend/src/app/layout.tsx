import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { AuthGuard } from "@/components/AuthGuard";
import { AuthProvider } from "@/lib/auth";
import { ProfileProvider } from "@/lib/profile";
import { TransactionProvider } from "@/lib/transactions";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Scaf Tracker",
  description: "Kelola keuangan lebih efektif setiap hari.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-dvh antialiased">
        <AuthProvider>
          <ProfileProvider>
            <TransactionProvider>
              <AuthGuard>{children}</AuthGuard>
            </TransactionProvider>
          </ProfileProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
