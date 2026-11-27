"use client";

import Link from "next/link";
import { useState } from "react";
import { BottomNav } from "@/components/BottomNav";
import { Icon, MobileShell } from "@/components/MobileShell";
import { axisLabel, niceMax } from "@/lib/analytics";
import { usePredictions, type PredictionPoint } from "@/lib/predictions";
import { DEFAULT_AVATAR, useProfile } from "@/lib/profile";
import { formatNumber, rupiah, useTransactions } from "@/lib/transactions";

function pickEvenIndices(length: number, count: number): number[] {
  if (length <= 0) return [];
  if (length <= count) return Array.from({ length }, (_, i) => i);
  return Array.from({ length: count }, (_, i) =>
    Math.round((i * (length - 1)) / (count - 1)),
  );
}

function buildSmoothLine(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1)
    return `M${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  let d = `M${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function BalanceChart({ points }: { points: PredictionPoint[] }) {
  const W = 294;
  const H = 180;

  const maxVal =
    points.length > 0
      ? niceMax(
          Math.max(
            ...points.map((p) =>
              Math.max(p.actual_balance ?? 0, p.predicted_balance),
            ),
            100000,
          ),
        )
      : 3000000;

  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => f * maxVal);

  const x = (i: number) =>
    points.length <= 1 ? 6 : 6 + (i / (points.length - 1)) * 282;
  const y = (v: number) => H - 4 - (Math.max(0, v) / maxVal) * (H - 10);

  const actualCoords = points
    .map((p, i) =>
      p.actual_balance !== null ? { i, x: x(i), y: y(p.actual_balance) } : null,
    )
    .filter(
      (item): item is { i: number; x: number; y: number } => item !== null,
    );

  const predCoords = points.map((p, i) => ({
    i,
    x: x(i),
    y: y(p.predicted_balance),
  }));

  const dotIndices = new Set(pickEvenIndices(actualCoords.length, 5));
  const visibleDots = actualCoords.filter((_, idx) => dotIndices.has(idx));

  const actualLine = buildSmoothLine(actualCoords);
  const actualArea =
    actualCoords.length >= 2
      ? `${actualLine} L${actualCoords[actualCoords.length - 1].x.toFixed(1)} ${H - 1} L${actualCoords[0].x.toFixed(1)} ${H - 1} Z`
      : "";

  // Garis proyeksi dibuat lurus tegas agar tidak bergelombang di setiap titik hari
  const predLine = predCoords
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
    )
    .join(" ");

  const labelIndices = pickEvenIndices(points.length, 6);

  return (
    <div className="flex flex-col gap-3 pb-2">
      <div className="flex items-stretch gap-2">
        <div className="flex w-[35px] shrink-0 flex-col justify-between whitespace-nowrap text-[8px] leading-none text-muted">
          {ticks.map((t, i) => (
            <span key={i}>{axisLabel(t)}</span>
          ))}
        </div>
        <div
          className="relative min-w-0 flex-1"
          style={{ aspectRatio: "294 / 180" }}
        >
          {[0, 45, 90, 135, 179].map((gy) => (
            <div
              key={gy}
              className="absolute inset-x-0 h-px bg-mint"
              style={{ top: `${(gy / 180) * 100}%` }}
            />
          ))}

          {points.length > 0 && (
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="absolute inset-0 size-full overflow-visible"
              role="img"
              aria-label="Grafik prediksi saldo"
            >
              <defs>
                <linearGradient
                  id="scafBalanceFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#16ba63" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#16ba63" stopOpacity="0" />
                </linearGradient>
              </defs>

              {points.length >= 2 && (
                <path
                  d={predLine}
                  fill="none"
                  stroke="#16ba63"
                  strokeOpacity="0.45"
                  strokeWidth="1.75"
                  strokeDasharray="5 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {actualArea && (
                <path d={actualArea} fill="url(#scafBalanceFill)" />
              )}

              {actualCoords.length >= 2 && (
                <path
                  d={actualLine}
                  fill="none"
                  stroke="#16ba63"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
            </svg>
          )}

          {visibleDots.map((pt) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={pt.i}
              alt=""
              src="/assets/90d89.svg"
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${(pt.x / W) * 100}%`,
                top: `${(pt.y / H) * 100}%`,
                width: `${(6 / W) * 100}%`,
                aspectRatio: "1",
              }}
            />
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <div className="w-[35px] shrink-0" />
        <div className="relative h-[10px] min-w-0 flex-1 text-[8px] text-muted">
          {labelIndices.map((idx, pos) => {
            const p = points[idx];
            if (!p) return null;
            const isFirst = pos === 0;
            const isLast = pos === labelIndices.length - 1;
            return (
              <span
                key={p.date}
                className={`absolute top-0 whitespace-nowrap ${isFirst ? "" : isLast ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: isLast ? "100%" : `${(x(idx) / W) * 100}%` }}
              >
                {p.label}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function BerandaPage() {
  const { balance, income, expense, history } = useTransactions();
  const { prediction } = usePredictions();
  const { profile } = useProfile();
  const [hidden, setHidden] = useState(false);

  const daily = prediction ? prediction.safe_to_spend_limit : 0;
  const zeroDate = prediction ? prediction.zero_date_short : "...";

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const todaySpent = history
    .filter((t) => t.type === "pengeluaran" && t.date === todayStr)
    .reduce((sum, t) => sum + t.amount, 0);

  const isOverDailyLimit =
    prediction?.status_peringatan === "BAHAYA (OVERSPENDING)" ||
    (todaySpent > 0 && todaySpent > daily);

  return (
    <MobileShell>
      <main className="flex-1 pb-[110px]">
        <section className="flex flex-col gap-5 px-6 pb-7 pt-8">
          <Link
            href="/profil"
            aria-label="Buka profil"
            className="flex items-center justify-between rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <div className="flex flex-col gap-[7px]">
              <h1 className="text-[21px] font-bold leading-none text-ink">
                Halo, {profile.name}
              </h1>
              <p className="text-[12px] text-muted">Yuk, kelola keuanganmu!</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Foto profil"
              src={profile.photo ?? DEFAULT_AVATAR}
              width={36}
              height={36}
              className="size-9 rounded-full object-cover"
            />
          </Link>

          <div className="flex min-h-[120px] flex-col justify-between gap-[15px] rounded-[14px] bg-brand p-5 text-white">
            <p className="text-[12px]">Total Saldo</p>
            <div className="flex items-center justify-between gap-3">
              <p
                className="whitespace-nowrap text-[30px] font-bold leading-none"
                aria-live="polite"
              >
                {hidden ? "Rp. ••••••" : `Rp. ${formatNumber(balance)}`}
              </p>
              <button
                type="button"
                onClick={() => setHidden((v) => !v)}
                aria-label={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"}
                className="cursor-pointer rounded p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <Icon name="31a41" size={21} />
              </button>
            </div>
          </div>

          <div className="flex gap-8 pb-1.5 pt-[3px]">
            <div className="flex flex-1 flex-col gap-[9px]">
              <p className="text-[12px] text-muted">Pemasukan bulan ini</p>
              <p className="text-[19px] font-bold text-[#168a63]">
                {rupiah(income)}
              </p>
            </div>
            <div className="flex w-[143px] flex-col gap-[9px]">
              <p className="text-[12px] text-muted">Pengeluaran bulan ini</p>
              <p className="text-[19px] font-bold text-[#d95c5c]">
                {rupiah(expense)}
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-[22px] px-6 pb-[26px] pt-3">
          <h2 className="text-[19px] font-bold text-ink">Ringkasan Keuangan</h2>
          <div className="flex gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-[14px] bg-white p-4">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-[14px] bg-brand">
                  <Icon name="77d70" size={14} />
                </span>
                <p className="whitespace-nowrap text-[12px] font-semibold text-muted">
                  Batas per hari
                </p>
              </div>
              <div className="flex flex-col gap-0.5 whitespace-nowrap">
                <p className="text-[24px] font-bold tracking-[-0.8px] text-ink">
                  {rupiah(daily)}
                </p>
                <p className="text-[12px] font-semibold text-muted">/ hari</p>
              </div>
              <p className="text-[11px] leading-[1.5] text-muted">
                Batas harian untuk pengeluaran agar saldo tetap aman.
              </p>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-[14px] bg-white p-4">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-[14px] bg-brand">
                  <Icon name="f2027" size={14} />
                </span>
                <p className="whitespace-nowrap text-[12px] font-semibold text-muted">
                  Saldo habis
                </p>
              </div>
              <p className="whitespace-nowrap text-[28px] font-bold tracking-[-0.8px] text-ink">
                {zeroDate}
              </p>
              <p className="text-[11px] leading-[1.5] text-muted">
                Perkiraan tanggal saldo mencapai saldo habis berdasarkan pola
                pengeluaran saat ini.
              </p>
            </div>
          </div>
        </section>

        {isOverDailyLimit && (
          <section className="px-6 pb-3">
            <div
              role="alert"
              className="flex flex-col gap-[14px] rounded-[14px] border border-[#E8931A] bg-[#FFF8EB] p-[18px]"
            >
              <div className="flex items-center gap-2">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#E8931A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-5 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <h2 className="text-[16px] font-bold text-ink">
                  Peringatan Anggaran
                </h2>
              </div>
              <p className="text-[13px] leading-[1.7] text-muted">
                Pengeluaran harianmu melebihi batas yang ditetapkan. Kurangi
                pengeluaran agar saldo tetap aman hingga akhir bulan.
              </p>
            </div>
          </section>
        )}

        <section className="flex flex-col gap-5 px-6 pt-4">
          <div className="flex items-center pb-1">
            <h2 className="flex-1 text-[17px] font-bold text-ink">
              Prediksi saldo
            </h2>
            <p className="text-[10px] text-muted">
              {prediction?.month_label ?? ""}
            </p>
          </div>
          <BalanceChart points={prediction?.chart_points ?? []} />
          <div className="flex items-center justify-center gap-1.5 pb-2">
            <Icon name="9fa55" size={15} />
            <p className="text-[10px] text-muted">
              Saldo aktual berdasarkan riwayat pengeluaran
            </p>
          </div>
        </section>

        <section className="px-6 pb-2 pt-[10px]">
          <div className="flex flex-col gap-[14px] rounded-[14px] bg-mint p-[18px]">
            <div className="flex items-center gap-2">
              <Icon name="c4634" size={19} />
              <h3 className="text-[16px] font-bold text-ink">Tips Keuangan</h3>
            </div>
            <p className="text-[13px] leading-[1.7] text-muted">
              Sisihkan 20% uang sakumu untuk tabungan agar masa depan lebih
              aman.
            </p>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                className="cursor-pointer text-[10px] font-bold text-brand"
              >
                LIHAT TIPS
              </button>
            </div>
          </div>
        </section>
      </main>

      <BottomNav active="beranda" />
    </MobileShell>
  );
}
