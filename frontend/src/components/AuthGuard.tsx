"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";

// Rute yang boleh diakses tanpa login
const PUBLIC_ROUTES = [
  "/",
  "/onboarding",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
];

// Rute khusus tamu yang otomatis dialihkan ke /beranda jika pengguna sudah login
const GUEST_ONLY_ROUTES = [
  "/onboarding",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
];

export function AuthGuard({ children }: { children: ReactNode }) {
  const { token, ready } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const isPublic = PUBLIC_ROUTES.includes(pathname);
  const isGuestOnly = GUEST_ONLY_ROUTES.includes(pathname);

  useEffect(() => {
    if (!ready) return;

    if (!token && !isPublic) {
      router.replace("/sign-in");
    } else if (token && isGuestOnly) {
      router.replace("/beranda");
    }
  }, [ready, token, isPublic, isGuestOnly, router]);

  // Tahan tampilan sementara selama memeriksa localStorage atau proses pengalihan rute
  if (!ready || (!token && !isPublic) || (token && isGuestOnly)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-white">
        <div className="size-8 animate-spin rounded-full border-4 border-mint border-t-brand" />
      </div>
    );
  }

  return <>{children}</>;
}
