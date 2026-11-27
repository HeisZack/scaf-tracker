"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon, MaskIcon, MobileShell } from "@/components/MobileShell";
import { CATEGORIES } from "@/components/TransactionForm";
import {
  inRange,
  pct,
  periodLabel,
  periodRange,
  shiftAnchor,
} from "@/lib/analytics";
import { useBudgets } from "@/lib/budgets";
import {
  CATEGORY_ICON,
  formatNumber,
  useTransactions,
} from "@/lib/transactions";

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function AnggaranPage() {
  const { history, last, loading: txLoading } = useTransactions();
  const [today] = useState(() => getTodayISO());
  const [manualAnchor, setManualAnchor] = useState<string | null>(null);

  const anchor = manualAnchor ?? last?.date ?? today;
  const monthKey = anchor.slice(0, 7);
  const range = periodRange("bulan", anchor);

  const {
    budgets,
    loading: budgetLoading,
    saveBudget,
    deleteBudget,
  } = useBudgets(monthKey);

  const [formOpen, setFormOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    CATEGORIES.pengeluaran[0].label,
  );
  const [digits, setDigits] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const spentMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of history) {
      if (tx.type === "pengeluaran" && inRange(tx, range)) {
        map[tx.category] = (map[tx.category] ?? 0) + tx.amount;
      }
    }
    return map;
  }, [history, range[0], range[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => {
    const budgetByCat = new Map(budgets.map((b) => [b.category, b]));
    const orderedCategories = Array.from(
      new Set([
        ...budgets.map((b) => b.category),
        ...Object.keys(spentMap).sort(
          (a, b) => (spentMap[b] ?? 0) - (spentMap[a] ?? 0),
        ),
      ]),
    );

    return orderedCategories.map((cat) => {
      const budget = budgetByCat.get(cat);
      const spent = spentMap[cat] ?? 0;
      const limit = budget?.amount ?? 0;
      const ratio = limit > 0 ? (spent / limit) * 100 : 0;
      const over = limit > 0 && spent > limit;
      return {
        category: cat,
        budgetId: budget?.id ?? null,
        spent,
        limit,
        ratio,
        over,
      };
    });
  }, [budgets, spentMap]);

  function openForm(cat?: string, currentLimit?: number) {
    const targetCat = cat ?? CATEGORIES.pengeluaran[0].label;
    const existing = budgets.find((b) => b.category === targetCat);
    const initialVal = currentLimit ?? existing?.amount ?? 0;
    setSelectedCategory(targetCat);
    setDigits(initialVal > 0 ? String(initialVal) : "");
    setFormError("");
    setFormOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const nominal = Number(digits || 0);
    if (nominal <= 0) {
      setFormError("Masukkan batas anggaran lebih dari Rp0.");
      return;
    }
    setSaving(true);
    try {
      await saveBudget(selectedCategory, nominal);
      setFormOpen(false);
      setDigits("");
      setFormError("");
    } catch {
      setFormError("Gagal menyimpan anggaran. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const loading = txLoading || budgetLoading;

  return (
    <MobileShell>
      <header className="flex h-12 items-center gap-3.5 px-6 pt-8">
        <Link
          href="/analisis"
          aria-label="Kembali"
          className="rounded p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <Icon name="a214f" size={22} />
        </Link>
        <h1 className="text-[24px] font-bold text-ink">Anggaran</h1>
      </header>

      <main className="flex flex-1 flex-col gap-5 px-6 pb-10 pt-6">
        <div className="flex h-12 rounded-xl bg-mint p-1">
          <div className="flex flex-1 items-center justify-center rounded-[9px] bg-brand text-[13px] font-semibold text-white">
            Anggaran
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => setManualAnchor(shiftAnchor("bulan", anchor, -1))}
            className="cursor-pointer rounded p-1 outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <Icon name="f0011" size={16} />
          </button>
          <p className="text-[13px] font-semibold text-ink" aria-live="polite">
            {periodLabel("bulan", anchor)}
          </p>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => setManualAnchor(shiftAnchor("bulan", anchor, 1))}
            className="cursor-pointer rounded p-1 outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <Icon name="08e3d" size={16} />
          </button>
        </div>

        {formOpen && (
          <form
            onSubmit={handleSave}
            className="flex flex-col gap-4 rounded-xl border border-mint bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-[14px] font-bold text-ink">
                Atur Batas Anggaran
              </p>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="cursor-pointer text-[12px] font-medium text-muted hover:text-ink"
              >
                Tutup
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-semibold text-ink">
                Kategori pengeluaran
              </span>
              <div className="grid grid-cols-4 gap-2.5">
                {CATEGORIES.pengeluaran.map((c) => {
                  const on = c.label === selectedCategory;
                  return (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => {
                        const existing = budgets.find(
                          (b) => b.category === c.label,
                        );
                        setSelectedCategory(c.label);
                        setDigits(existing ? String(existing.amount) : "");
                        setFormError("");
                      }}
                      className="flex cursor-pointer flex-col items-center gap-1.5 outline-none"
                    >
                      <span
                        className={`flex h-10 w-full items-center justify-center rounded-[10px] transition ${on ? "bg-brand text-white" : "bg-mint text-brand hover:brightness-95"}`}
                      >
                        <MaskIcon name={c.icon} size={18} />
                      </span>
                      <span
                        className={`text-[10px] text-ink ${on ? "font-semibold" : ""}`}
                      >
                        {c.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="budget-limit"
                className="text-[12px] font-semibold text-ink"
              >
                Batas maksimal ({periodLabel("bulan", anchor)})
              </label>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-mint px-3.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
                <span className="text-[14px] font-medium text-muted">Rp</span>
                <input
                  id="budget-limit"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  placeholder="0"
                  value={digits ? formatNumber(Number(digits)) : ""}
                  onChange={(e) => {
                    setDigits(e.target.value.replace(/\D/g, "").slice(0, 12));
                    setFormError("");
                  }}
                  className="min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-ink outline-none placeholder:text-muted/50"
                />
              </div>
              {formError && (
                <p role="alert" className="text-[11px] text-[#d95c5c]">
                  {formError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="h-11 w-full cursor-pointer rounded-xl bg-brand text-[13px] font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan Anggaran"}
            </button>
          </form>
        )}

        {loading && items.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-muted">
            Memuat data anggaran...
          </p>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-muted">
            Belum ada pengeluaran maupun batas anggaran pada bulan ini.
          </p>
        ) : (
          <ul className="flex flex-col gap-6">
            {items.map((item, i) => {
              const barWidth = item.limit > 0 ? Math.min(100, item.ratio) : 0;
              return (
                <li key={item.category} className="flex flex-col gap-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex size-[42px] shrink-0 items-center justify-center rounded-xl text-muted ${i === 0 ? "bg-white" : "bg-mint"}`}
                    >
                      <MaskIcon
                        name={
                          CATEGORY_ICON[item.category] ?? CATEGORY_ICON.Lainnya
                        }
                        size={22}
                      />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <p className="text-[15px] font-semibold text-ink">
                        {item.category}
                      </p>
                      {item.limit > 0 ? (
                        <p
                          className={`text-[11px] ${item.over ? "font-medium text-[#d95c5c]" : "text-muted"}`}
                        >
                          Terpakai Rp{formatNumber(item.spent)} / Rp
                          {formatNumber(item.limit)}
                        </p>
                      ) : (
                        <p className="text-[11px] text-muted">
                          Terpakai Rp{formatNumber(item.spent)} • Belum ada
                          batas
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      {item.limit > 0 ? (
                        <>
                          <p
                            className={`text-[12px] font-semibold ${item.over ? "text-[#d95c5c]" : "text-muted"}`}
                          >
                            {pct(item.ratio)}
                          </p>
                          <div className="flex items-center gap-2 text-[10px]">
                            <button
                              type="button"
                              onClick={() =>
                                openForm(item.category, item.limit)
                              }
                              className="cursor-pointer font-semibold text-brand hover:underline"
                            >
                              Ubah
                            </button>
                            {item.budgetId !== null && (
                              <button
                                type="button"
                                onClick={() => deleteBudget(item.budgetId!)}
                                className="cursor-pointer font-medium text-[#d95c5c] hover:underline"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openForm(item.category)}
                          className="cursor-pointer rounded-lg bg-mint px-2.5 py-1 text-[11px] font-semibold text-brand hover:brightness-95"
                        >
                          Atur batas
                        </button>
                      )}
                    </div>
                  </div>

                  {item.limit > 0 && (
                    <div
                      className="h-[5px] overflow-hidden rounded-full bg-mint"
                      role="progressbar"
                      aria-valuenow={Math.round(barWidth)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${item.category} ${pct(item.ratio)}`}
                    >
                      <div
                        className={`h-full rounded-full transition-all ${item.over ? "bg-[#d95c5c]" : "bg-brand"}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-2 flex flex-col items-center gap-6">
          <button
            type="button"
            onClick={() => openForm()}
            className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand text-[14px] font-semibold text-white transition hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
          >
            <span className="text-[18px] leading-none">+</span> Tambah Anggaran
          </button>
          <p className="text-[11px] text-muted">
            Atur batas pengeluaran, wujudkan target keuanganmu.
          </p>
        </div>
      </main>
    </MobileShell>
  );
}
