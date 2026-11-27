"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useTransactions } from "@/lib/transactions";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export type PredictionPoint = {
  date: string;
  label: string;
  actual_balance: number | null;
  predicted_balance: number;
};

export type PredictionResult = {
  has_data: boolean;
  active_days: number;
  month_label: string;
  current_balance: number;
  today_expense: number;
  ema_expense: number;
  safe_to_spend_limit: number;
  status_peringatan: string;
  slope: number;
  zero_date_short: string;
  zero_date_str: string;
  mae_score: number;
  chart_points: PredictionPoint[];
};

export function usePredictions() {
  const { token, logout } = useAuth();
  const { history } = useTransactions();
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setPrediction(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    async function loadPredictions() {
      try {
        const res = await fetch(`${API_BASE}/predictions`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          logout();
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: PredictionResult = await res.json();
        if (active) setPrediction(data);
      } catch (err) {
        console.error("Gagal memuat prediksi saldo:", err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPredictions();
    return () => {
      active = false;
    };
  }, [token, history, logout]);

  return { prediction, loading };
}
