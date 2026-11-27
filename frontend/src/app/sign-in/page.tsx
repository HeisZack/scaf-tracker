"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import {
  AuthShell,
  Checkbox,
  Field,
  PasswordField,
  PrimaryButton,
  SocialSection,
  SwitchLink,
} from "@/components/AuthParts";
import { useAuth } from "@/lib/auth";

export default function SignInPage() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();
  const { login } = useAuth();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    const next: Record<string, string> = {};

    if (!/^\S+@\S+\.\S+$/.test(email))
      next.email = "Masukkan email yang valid.";
    if (!password) next.password = "Kata sandi wajib diisi.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await login(email, password);
      router.replace("/beranda");
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : "Gagal masuk ke akun.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <Logo className="w-[137px]" />
      <h1 className="mt-1 text-[32px] font-bold leading-[1.15] text-ink">
        Masuk ke Akun
      </h1>
      <p className="mt-3 text-[15px] leading-[1.6] text-muted">
        Selamat Datang Kembali!
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-5">
        <Field
          label="Email"
          id="email"
          name="email"
          type="email"
          icon="/assets/4524c.svg"
          placeholder="nama@email.com"
          autoComplete="email"
          error={errors.email}
        />
        <PasswordField
          label="Kata sandi"
          id="password"
          name="password"
          placeholder="Kata sandi"
          autoComplete="current-password"
          error={errors.password}
        />
        <div className="flex items-center justify-between gap-3">
          <Checkbox
            id="remember"
            size={18}
            checked={remember}
            onChange={setRemember}
          >
            <span className="text-[12px] text-muted">Ingat saya</span>
          </Checkbox>
          <Link
            href="/forgot-password"
            className="text-[12px] font-bold text-ink hover:underline"
          >
            Lupa kata sandi?
          </Link>
        </div>
        {errors.form && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-600"
          >
            {errors.form}
          </p>
        )}
        <PrimaryButton type="submit">
          {submitting ? "Memproses..." : "Masuk"}
        </PrimaryButton>
      </form>
      <div className="mt-6 flex flex-col gap-6">
        <SocialSection />
        <SwitchLink text="Belum punya akun?" href="/sign-up" label="Daftar" />
      </div>
    </AuthShell>
  );
}
