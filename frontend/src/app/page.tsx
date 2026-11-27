"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/lib/auth";

const SPLASH_DURATION_MS = 2200;

export default function SplashPage() {
  const router = useRouter();
  const { token, ready } = useAuth();
  const [progress, setProgress] = useState(0);

  // Animasikan bilah hijau dari 0% ke 100% secara mulus
  useEffect(() => {
    let frameId: number;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const next = Math.min(100, (elapsed / SPLASH_DURATION_MS) * 100);
      setProgress(next);

      if (next < 100) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, []);

  // Pindah otomatis setelah loading bar mencapai 100% dan status sesi siap
  useEffect(() => {
    if (progress < 100 || !ready) return;

    const timer = setTimeout(() => {
      router.replace(token ? "/beranda" : "/onboarding");
    }, 150);

    return () => clearTimeout(timer);
  }, [progress, ready, token, router]);

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-10 md:flex-row md:gap-16 lg:gap-24">
        <div className="flex flex-col items-center md:items-start">
          <Logo variant="large" className="w-[216px] md:w-[280px]" />
          <p className="-mt-3 max-w-[180px] text-center text-[15px] leading-[1.35] text-muted md:max-w-[240px] md:text-left md:text-[17px]">
            Kelola Keuangan Lebih Efektif Setiap Hari.
          </p>
        </div>
        <Image
          src="/assets/aeb74.png"
          alt="Ilustrasi pelacakan keuangan"
          width={408}
          height={612}
          priority
          className="h-auto w-[min(70vw,300px)] md:w-[340px] lg:w-[380px]"
        />
      </div>

      <div className="px-4 pb-10 sm:px-8">
        <p
          className="mb-4 text-center text-[13px] text-muted"
          aria-live="polite"
        >
          Memuat aplikasi...
        </p>
        <div
          role="progressbar"
          aria-label="Memuat aplikasi"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mx-auto h-1.5 w-full max-w-3xl overflow-hidden rounded-[3px] bg-mint/60"
        >
          <div
            className="h-full rounded-[3px] bg-brand transition-[width] duration-75 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </main>
  );
}
