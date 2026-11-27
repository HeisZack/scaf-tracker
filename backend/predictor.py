import math
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd

CYCLE_DAYS = 30
PRIMARY_INCOME_CATEGORIES = {"Uang saku", "Gaji", "Beasiswa"}

BULAN_ID = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]

BULAN_SHORT_ID = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
]


def _safe_float(val: Any, default: float = 0.0) -> float:
    try:
        f = float(val)
        return f if math.isfinite(f) else default
    except (TypeError, ValueError):
        return default


def _format_short_date(d: date) -> str:
    return f"{d.day:02d} {BULAN_SHORT_ID[d.month - 1]}"


def _format_long_date(d: date) -> str:
    return f"{d.day} {BULAN_ID[d.month - 1]} {d.year}"


def _format_cycle_label(start_date: date, end_date: date) -> str:
    if start_date.month == end_date.month and start_date.year == end_date.year:
        return f"{start_date.day:02d}–{end_date.day:02d} {BULAN_SHORT_ID[end_date.month - 1]} {end_date.year}"
    if start_date.year == end_date.year:
        return (
            f"{start_date.day:02d} {BULAN_SHORT_ID[start_date.month - 1]} – "
            f"{end_date.day:02d} {BULAN_SHORT_ID[end_date.month - 1]} {end_date.year}"
        )
    return (
        f"{start_date.day:02d} {BULAN_SHORT_ID[start_date.month - 1]} {start_date.year} – "
        f"{end_date.day:02d} {BULAN_SHORT_ID[end_date.month - 1]} {end_date.year}"
    )


def _detect_cycle_start(df_all: pd.DataFrame, today: date) -> date:
    """
    Menentukan Hari ke-1 siklus 30 hari dari tanggal pemasukan utama terbaru.
    """
    past_or_today = df_all[df_all["date"] <= today]
    if past_or_today.empty:
        return df_all["date"].min()

    incomes = past_or_today[past_or_today["type"] == "pemasukan"]
    if not incomes.empty:
        primary_incomes = incomes[incomes["category"].isin(PRIMARY_INCOME_CATEGORIES)]
        if not primary_incomes.empty:
            return primary_incomes["date"].max()
        return incomes["date"].max()

    return past_or_today["date"].min()


# =====================================================================
# MODUL 2: ALGORITMA EXPONENTIAL MOVING AVERAGE & BATAS HARIAN 30 HARI
# =====================================================================
def calculate_ema_safe_to_spend(
    df_daily: pd.DataFrame,
    cycle_days: int = CYCLE_DAYS,
    span_window: int = 5,
) -> pd.DataFrame:
    df = df_daily.copy()
    df["ema_expense"] = df["actual_expense"].ewm(span=span_window, adjust=False).mean()

    # Sisa hari inklusif dalam siklus 30 hari (Hari ke-1 -> sisa 30 hari, Hari ke-30 -> sisa 1 hari)
    df["remaining_days"] = np.maximum(cycle_days - df["day"] + 1, 1)

    # Saldo sebelum pengeluaran hari tersebut dibagi sisa hari siklus = batas harian maksimal hari itu
    df["balance_start_of_day"] = df["actual_balance"] + df["actual_expense"]
    df["safe_to_spend_limit"] = np.maximum(
        df["balance_start_of_day"] / df["remaining_days"],
        0.0,
    ).round(2)

    df["status_peringatan"] = np.where(
        (df["actual_expense"] > 0)
        & (
            (df["actual_expense"] > df["safe_to_spend_limit"])
            | (df["ema_expense"] > df["safe_to_spend_limit"])
        ),
        "BAHAYA (OVERSPENDING)",
        "AMAN",
    )
    return df


# =====================================================================
# MODUL 3: REGRESI LINIER DERET WAKTU + PENSTABIL DATA AWAL (< 5 HARI)
# =====================================================================
def predict_zero_balance_date(
    df_daily: pd.DataFrame,
    cycle_start: date,
    today: date,
    current_balance: int,
    ema_expense: float,
) -> Dict[str, Any]:
    n_days = len(df_daily)
    m = 0.0
    c = float(current_balance)
    mae_score = 0.0

    # Hitung Regresi Linier & MAE jika tersedia >= 2 titik hari
    if n_days >= 2:
        X = df_daily["day"].values.astype(float)
        y = df_daily["actual_balance"].values.astype(float)
        m_raw, c_raw = np.polyfit(X, y, 1)
        m = _safe_float(m_raw)
        c = _safe_float(c_raw)
        y_pred = (m * X) + c
        mae_score = _safe_float(np.mean(np.abs(y - y_pred)))

    # Kondisi 0: Saldo sudah habis (<= 0)
    if current_balance <= 0:
        return {
            "method": "depleted",
            "slope": m,
            "intercept": c,
            "burn_rate": ema_expense,
            "zero_day_float": float(n_days),
            "zero_day_int": n_days,
            "zero_date_short": _format_short_date(today),
            "zero_date_str": f"{_format_long_date(today)} (Saldo habis)",
            "mae_score": mae_score,
        }

    # Kondisi 1 (Regresi Linier penuh saat data >= 5 hari dan tren menurun m < 0)
    if n_days >= 5 and m < 0:
        zero_day_float = _safe_float(-c / m)
        zero_day_int = int(np.ceil(zero_day_float))
        if 0 < zero_day_int <= 3650:
            predicted_zero_date = cycle_start + timedelta(days=max(zero_day_int - 1, 0))
            return {
                "method": "regression",
                "slope": m,
                "intercept": c,
                "burn_rate": abs(m),
                "zero_day_float": zero_day_float,
                "zero_day_int": zero_day_int,
                "zero_date_short": _format_short_date(predicted_zero_date),
                "zero_date_str": _format_long_date(predicted_zero_date),
                "mae_score": mae_score,
            }

    # Kondisi 2 (Penstabil fase awal 1-4 hari atau tren naik/datar m >= 0):
    # Menggunakan rata-rata pengeluaran harian kumulatif / EMA agar proyeksi realistis
    avg_expense = _safe_float(df_daily["actual_expense"].mean())
    burn_rate = avg_expense if n_days < 5 and avg_expense > 0 else (ema_expense if ema_expense > 0 else avg_expense)

    if burn_rate > 0:
        days_left_float = current_balance / burn_rate
        days_left_int = max(1, int(np.ceil(days_left_float)))
        if days_left_int <= 3650:
            predicted_zero_date = today + timedelta(days=days_left_int)
            return {
                "method": "ema_fallback",
                "slope": m,
                "intercept": c,
                "burn_rate": burn_rate,
                "zero_day_float": days_left_float,
                "zero_day_int": days_left_int,
                "zero_date_short": _format_short_date(predicted_zero_date),
                "zero_date_str": _format_long_date(predicted_zero_date),
                "mae_score": mae_score,
            }
        return {
            "method": "ema_fallback",
            "slope": m,
            "intercept": c,
            "burn_rate": burn_rate,
            "zero_day_float": days_left_float,
            "zero_day_int": days_left_int,
            "zero_date_short": "> 10 Thn",
            "zero_date_str": "Lebih dari 10 tahun",
            "mae_score": mae_score,
        }

    # Kondisi 3: Baru menerima uang saku dan belum ada pengeluaran sama sekali (burn_rate == 0)
    # Tampilkan target akhir siklus 30 hari sebagai acuan ketahanan
    cycle_end = cycle_start + timedelta(days=CYCLE_DAYS - 1)
    return {
        "method": "no_expense",
        "slope": m,
        "intercept": c,
        "burn_rate": 0.0,
        "zero_day_float": float(CYCLE_DAYS),
        "zero_day_int": CYCLE_DAYS,
        "zero_date_short": _format_short_date(cycle_end),
        "zero_date_str": f"{_format_long_date(cycle_end)} (Target 30 hari)",
        "mae_score": mae_score,
    }


# =====================================================================
# PIPELINE UTAMA SIKLUS 30 HARI UANG SAKU
# =====================================================================
def run_prediction_pipeline(
    transactions: List[Any],
    reference_date: Optional[date] = None,
) -> Dict[str, Any]:
    today = reference_date or date.today()
    default_end = today + timedelta(days=CYCLE_DAYS - 1)

    if not transactions:
        return {
            "has_data": False,
            "active_days": 0,
            "month_label": _format_cycle_label(today, default_end),
            "current_balance": 0,
            "today_expense": 0,
            "ema_expense": 0.0,
            "safe_to_spend_limit": 0,
            "status_peringatan": "AMAN",
            "slope": 0.0,
            "zero_date_short": "Belum ada",
            "zero_date_str": "Catat uang saku pertamamu untuk memulai siklus 30 hari",
            "mae_score": 0.0,
            "chart_points": [],
        }

    records = []
    for tx in transactions:
        try:
            tx_date = datetime.strptime(tx.date, "%Y-%m-%d").date()
        except ValueError:
            continue
        records.append({
            "date": tx_date,
            "type": tx.type,
            "category": getattr(tx, "category", ""),
            "amount": int(tx.amount),
        })

    if not records:
        return {
            "has_data": False,
            "active_days": 0,
            "month_label": _format_cycle_label(today, default_end),
            "current_balance": 0,
            "today_expense": 0,
            "ema_expense": 0.0,
            "safe_to_spend_limit": 0,
            "status_peringatan": "AMAN",
            "slope": 0.0,
            "zero_date_short": "Belum ada",
            "zero_date_str": "Catat uang saku pertamamu untuk memulai siklus 30 hari",
            "mae_score": 0.0,
            "chart_points": [],
        }

    df_all = pd.DataFrame(records)

    # Hari ke-1 = tanggal terima uang saku; Hari ke-30 = +29 hari ke depan
    cycle_start = _detect_cycle_start(df_all, today)
    if cycle_start > today:
        cycle_start = today
    cycle_end = cycle_start + timedelta(days=CYCLE_DAYS - 1)
    cycle_label = _format_cycle_label(cycle_start, cycle_end)

    # Sisa saldo sebelum siklus uang saku saat ini dimulai
    prior_df = df_all[df_all["date"] < cycle_start]
    prior_income = int(prior_df[prior_df["type"] == "pemasukan"]["amount"].sum()) if not prior_df.empty else 0
    prior_expense = int(prior_df[prior_df["type"] == "pengeluaran"]["amount"].sum()) if not prior_df.empty else 0
    carry_over_balance = prior_income - prior_expense

    curr_df = df_all[(df_all["date"] >= cycle_start) & (df_all["date"] <= today)]

    # Reindexing harian dari Hari ke-1 (cycle_start) sampai hari ini
    all_dates = pd.date_range(start=cycle_start, end=today, freq="D")
    daily_rows = []
    running_balance = carry_over_balance

    for idx, ts in enumerate(all_dates, start=1):
        d = ts.date()
        day_tx = curr_df[curr_df["date"] == d]
        inc = int(day_tx[day_tx["type"] == "pemasukan"]["amount"].sum()) if not day_tx.empty else 0
        exp = int(day_tx[day_tx["type"] == "pengeluaran"]["amount"].sum()) if not day_tx.empty else 0
        running_balance += inc - exp
        daily_rows.append({
            "day": idx,
            "date": d,
            "actual_income": inc,
            "actual_expense": exp,
            "actual_balance": running_balance,
        })

    df_daily = pd.DataFrame(daily_rows)

    # Jalankan Modul 2 (Batas Harian Maksimal 30 Hari & EMA)
    df_ema = calculate_ema_safe_to_spend(df_daily, cycle_days=CYCLE_DAYS, span_window=5)
    latest = df_ema.iloc[-1]

    ema_expense = round(_safe_float(latest["ema_expense"]), 2)
    safe_limit = int(round(_safe_float(latest["safe_to_spend_limit"])))
    today_expense = int(latest["actual_expense"])
    current_balance = int(latest["actual_balance"])
    status_peringatan = str(latest["status_peringatan"])

    # Jalankan Modul 3 (Proyeksi Saldo Habis)
    reg_result = predict_zero_balance_date(
        df_daily=df_daily,
        cycle_start=cycle_start,
        today=today,
        current_balance=current_balance,
        ema_expense=ema_expense,
    )

    # Bangun 30 titik grafik dari Hari ke-1 (cycle_start) sampai Hari ke-30 (cycle_end)
    chart_end = max(cycle_end, today)
    full_cycle_dates = pd.date_range(start=cycle_start, end=chart_end, freq="D")
    actual_map = {row["date"]: int(row["actual_balance"]) for _, row in df_daily.iterrows()}
    chart_points = []

    for idx, ts in enumerate(full_cycle_dates, start=1):
        d = ts.date()
        label = _format_short_date(d)
        actual_val = actual_map.get(d)

        if reg_result["method"] == "regression":
            raw_pred = (reg_result["slope"] * idx) + reg_result["intercept"]
            pred_val = max(0, int(round(_safe_float(raw_pred))))
        elif reg_result["method"] == "ema_fallback" and reg_result["burn_rate"] > 0:
            if d <= today and actual_val is not None:
                pred_val = max(0, actual_val)
            else:
                days_ahead = max(0, (d - today).days)
                pred_val = max(0, int(round(current_balance - (reg_result["burn_rate"] * days_ahead))))
        else:
            # Belum ada pengeluaran: tampilkan garis proyeksi ideal menuju Rp0 di Hari ke-30
            if d <= today and actual_val is not None:
                pred_val = max(0, actual_val)
            else:
                days_ahead = max(0, (d - today).days)
                pred_val = max(0, int(round(current_balance - (safe_limit * days_ahead))))

        chart_points.append({
            "date": d.isoformat(),
            "label": label,
            "actual_balance": actual_val,
            "predicted_balance": pred_val,
        })

    return {
        "has_data": True,
        "active_days": len(df_daily),
        "month_label": cycle_label,
        "current_balance": current_balance,
        "today_expense": today_expense,
        "ema_expense": ema_expense,
        "safe_to_spend_limit": safe_limit,
        "status_peringatan": status_peringatan,
        "slope": round(_safe_float(reg_result["slope"]), 2),
        "zero_date_short": reg_result["zero_date_short"],
        "zero_date_str": reg_result["zero_date_str"],
        "mae_score": round(_safe_float(reg_result["mae_score"]), 2),
        "chart_points": chart_points,
    }