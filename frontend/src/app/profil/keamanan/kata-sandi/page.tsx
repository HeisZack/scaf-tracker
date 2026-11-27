"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, MobileShell } from "@/components/MobileShell";
import { useAuth } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export default function UbahKataSandiPage() {
  const router = useRouter();
  const { token, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");

    if (!currentPassword) {
      return setError("Masukkan kata sandi saat ini.");
    }
    if (newPassword.length < 8) {
      return setError("Kata sandi baru minimal 8 karakter.");
    }
    if (newPassword !== confirmPassword) {
      return setError("Konfirmasi kata sandi baru tidak cocok.");
    }
    if (currentPassword === newPassword) {
      return setError(
        "Kata sandi baru tidak boleh sama dengan kata sandi lama.",
      );
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });

      if (res.status === 401) {
        logout();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return setError(data.detail ?? "Gagal memperbarui kata sandi.");
      }

      setSuccess(true);
      setTimeout(() => {
        router.replace("/profil/keamanan");
      }, 1000);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MobileShell>
      <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col">
        <header className="flex h-12 items-center gap-3.5 px-6 pt-8">
          <Link
            href="/profil/keamanan"
            aria-label="Kembali"
            className="rounded p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <Icon name="a214f" size={22} />
          </Link>
          <h1 className="text-[20px] font-bold text-ink">Ubah Kata Sandi</h1>
        </header>

        <div className="flex flex-1 flex-col gap-5 px-6 pb-10 pt-7">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="current-password"
              className="text-[12px] font-semibold text-ink"
            >
              Kata sandi saat ini
            </label>
            <div className="flex h-12 items-center gap-2 rounded-xl border border-mint bg-white px-4 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
              <input
                id="current-password"
                type={showCurrent ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi lama"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setError("");
                }}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/60"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="cursor-pointer text-[11px] font-semibold text-muted hover:text-ink"
              >
                {showCurrent ? "Sembunyikan" : "Lihat"}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="new-password"
              className="text-[12px] font-semibold text-ink"
            >
              Kata sandi baru
            </label>
            <div className="flex h-12 items-center gap-2 rounded-xl border border-mint bg-white px-4 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
              <input
                id="new-password"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError("");
                }}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/60"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="cursor-pointer text-[11px] font-semibold text-muted hover:text-ink"
              >
                {showNew ? "Sembunyikan" : "Lihat"}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="confirm-password"
              className="text-[12px] font-semibold text-ink"
            >
              Konfirmasi kata sandi baru
            </label>
            <div className="flex h-12 items-center gap-2 rounded-xl border border-mint bg-white px-4 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
              <input
                id="confirm-password"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Ulangi kata sandi baru"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError("");
                }}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/60"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="cursor-pointer text-[11px] font-semibold text-muted hover:text-ink"
              >
                {showConfirm ? "Sembunyikan" : "Lihat"}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[#d95c5c]/10 px-3.5 py-2.5 text-[12px] font-medium text-[#d95c5c]"
            >
              {error}
            </p>
          )}

          {success && (
            <p
              role="status"
              className="rounded-xl bg-mint px-3.5 py-2.5 text-[12px] font-semibold text-[#168a63]"
            >
              Kata sandi berhasil diperbarui! Mengalihkan...
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || success}
            className="mt-auto h-[50px] w-full cursor-pointer rounded-xl bg-brand text-[14px] font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
          >
            {submitting ? "Menyimpan..." : "Simpan Kata Sandi"}
          </button>
        </div>
      </form>
    </MobileShell>
  );
}
