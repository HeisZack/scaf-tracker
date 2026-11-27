"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export type BudgetItem = {
  id: number;
  category: string;
  amount: number;
  month: string;
};

export function useBudgets(month: string) {
  const { token, logout } = useAuth();
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBudgets = useCallback(async () => {
    if (!token) {
      setBudgets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/budgets?month=${encodeURIComponent(month)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (res.status === 401) {
        logout();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: BudgetItem[] = await res.json();
      setBudgets(data);
    } catch (err) {
      console.error("Gagal memuat anggaran:", err);
    } finally {
      setLoading(false);
    }
  }, [token, month, logout]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  async function saveBudget(category: string, amount: number) {
    if (!token) return;
    const res = await fetch(`${API_BASE}/budgets`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ category, amount, month }),
    });
    if (res.status === 401) {
      logout();
      return;
    }
    if (!res.ok) throw new Error("Gagal menyimpan anggaran.");
    const saved: BudgetItem = await res.json();
    setBudgets((prev) => {
      const idx = prev.findIndex((b) => b.category === saved.category);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [...prev, saved];
    });
  }

  async function deleteBudget(budgetId: number) {
    if (!token) return;
    const res = await fetch(`${API_BASE}/budgets/${budgetId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      logout();
      return;
    }
    if (!res.ok) throw new Error("Gagal menghapus anggaran.");
    setBudgets((prev) => prev.filter((b) => b.id !== budgetId));
  }

  return { budgets, loading, saveBudget, deleteBudget };
}
