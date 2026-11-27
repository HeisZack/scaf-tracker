"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export type TxType = "pemasukan" | "pengeluaran";

export type Transaction = {
  id: string;
  type: TxType;
  amount: number;
  category: string;
  date: string; // ISO yyyy-mm-dd
  time: string; // HH.MM
  note: string;
  icon?: string;
};

export type NewTransaction = Omit<Transaction, "id" | "time">;

type Store = {
  balance: number;
  income: number;
  expense: number;
  last: Transaction | null;
  history: Transaction[];
  loading: boolean;
  add: (tx: NewTransaction) => Promise<void>;
  update: (id: string, patch: NewTransaction) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function TransactionProvider({ children }: { children: ReactNode }) {
  const { token, logout } = useAuth();
  const [last, setLast] = useState<Transaction | null>(null);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!token) {
      setHistory([]);
      setLast(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    async function loadTransactions() {
      try {
        const res = await fetch(`${API_BASE}/transactions`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          logout();
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: Transaction[] = await res.json();
        if (active) setHistory(data);
      } catch (err) {
        console.error("Gagal memuat transaksi dari backend:", err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTransactions();
    return () => {
      active = false;
    };
  }, [token, logout]);

  const { balance, income, expense } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of history) {
      if (tx.type === "pemasukan") inc += tx.amount;
      else exp += tx.amount;
    }
    return { income: inc, expense: exp, balance: inc - exp };
  }, [history]);

  const add = useCallback(
    async (input: NewTransaction) => {
      if (!token) return;
      const now = new Date();
      const tempId = `temp-${now.getTime()}`;
      const optimisticTx: Transaction = {
        ...input,
        id: tempId,
        time: `${String(now.getHours()).padStart(2, "0")}.${String(now.getMinutes()).padStart(2, "0")}`,
      };

      setHistory((h) => [optimisticTx, ...h]);
      setLast(optimisticTx);

      try {
        const res = await fetch(`${API_BASE}/transactions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(input),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const saved: Transaction = await res.json();

        setHistory((h) => h.map((item) => (item.id === tempId ? saved : item)));
        setLast(saved);
      } catch (err) {
        console.error("Gagal menyimpan transaksi:", err);
        setHistory((h) => h.filter((item) => item.id !== tempId));
      }
    },
    [token],
  );

  const update = useCallback(
    async (id: string, patch: NewTransaction) => {
      if (!token) return;
      const snapshot = history;
      setHistory((h) => h.map((x) => (x.id === id ? { ...x, ...patch } : x)));

      try {
        const res = await fetch(`${API_BASE}/transactions/${id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const updated: Transaction = await res.json();
        setHistory((h) => h.map((x) => (x.id === id ? updated : x)));
      } catch (err) {
        console.error("Gagal memperbarui transaksi:", err);
        setHistory(snapshot);
      }
    },
    [history, token],
  );

  const remove = useCallback(
    async (id: string) => {
      if (!token) return;
      const snapshot = history;
      setHistory((h) => h.filter((x) => x.id !== id));

      try {
        const res = await fetch(`${API_BASE}/transactions/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        console.error("Gagal menghapus transaksi:", err);
        setHistory(snapshot);
      }
    },
    [history, token],
  );

  const value = useMemo(
    () => ({
      balance,
      income,
      expense,
      last,
      history,
      loading,
      add,
      update,
      remove,
    }),
    [balance, income, expense, last, history, loading, add, update, remove],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTransactions() {
  const v = useContext(Ctx);
  if (!v)
    throw new Error("useTransactions must be used inside TransactionProvider");
  return v;
}

export const formatNumber = (n: number) => n.toLocaleString("id-ID");
export const rupiah = (n: number) =>
  `${n < 0 ? "-" : ""}Rp${formatNumber(Math.abs(n))}`;

const MONTHS_LONG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
export function formatDateLong(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS_LONG[m - 1]} ${y}`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
export function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
}

export const CATEGORY_ICON: Record<string, string> = {
  "Uang saku": "1fbad",
  Gaji: "8df5b",
  Freelance: "24587",
  Hadiah: "16ba8",
  Beasiswa: "1e8d4",
  Makanan: "9a2d4",
  Transport: "06233",
  Transportasi: "06233",
  Kuliah: "5ac64",
  Pendidikan: "5ac64",
  Belanja: "4eaec",
  Hiburan: "79097",
  Kesehatan: "a0fef",
  Tagihan: "96167",
  Elektronik: "76459",
  smartphone: "97a9e",
  Lainnya: "0e04e",
};
