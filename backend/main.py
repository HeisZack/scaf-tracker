import os

from contextlib import asynccontextmanager
from datetime import datetime
from typing import List

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import predictor
import auth
import models
import schemas
from database import Base, engine, get_db

import bcrypt
from typing import Optional
from fastapi import HTTPException, status


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

import time

os.environ["TZ"] = "Asia/Jakarta"
if hasattr(time, "tzset"):
    time.tzset()
app = FastAPI(title="Scaf Tracker API", lifespan=lifespan)

frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    frontend_url.rstrip("/"),
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"status": "ok", "message": "Backend Scaf Tracker berjalan lancar"}


# ==================== ENDPOINT AUTENTIKASI ====================

@app.post("/api/auth/register", response_model=schemas.TokenResponse, status_code=201)
def register(payload: schemas.RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email sudah terdaftar",
        )

    new_user = models.User(
        name=payload.name,
        email=payload.email,
        hashed_password=auth.hash_password(payload.password),
        phone="",
        birth="",
        photo=None,
        language="id",
        notif={
            "master": True,
            "reminder": True,
            "time": "20:00",
            "budget": True,
            "weekly": True,
            "tips": False,
        },
        security={
            "twoStep": False,
            "pin": True,
            "pinLength": 6,
            "biometric": False,
            "autoLock": "1 menit",
        },
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = auth.create_access_token(new_user.id)
    return {"access_token": token, "token_type": "bearer", "user": new_user}


@app.post("/api/auth/login", response_model=schemas.TokenResponse)
def login(payload: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user or not auth.verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email atau kata sandi salah",
        )

    token = auth.create_access_token(user.id)
    return {"access_token": token, "token_type": "bearer", "user": user}


# ==================== ENDPOINT TRANSAKSI (TERPROTEKSI JWT) ====================

@app.get("/api/transactions", response_model=List[schemas.TransactionResponse])
def get_transactions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    return (
        db.query(models.Transaction)
        .filter(models.Transaction.user_id == current_user.id)
        .order_by(models.Transaction.date.desc(), models.Transaction.time.desc())
        .all()
    )


@app.post("/api/transactions", response_model=schemas.TransactionResponse, status_code=201)
def create_transaction(
    payload: schemas.TransactionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    now = datetime.now()
    new_tx = models.Transaction(
        id=f"t{int(now.timestamp() * 1000)}",
        user_id=current_user.id,
        type=payload.type,
        amount=payload.amount,
        category=payload.category,
        date=payload.date,
        time=now.strftime("%H.%M"),
        note=payload.note,
        icon=payload.icon,
    )
    db.add(new_tx)
    db.commit()
    db.refresh(new_tx)
    return new_tx


@app.put("/api/transactions/{tx_id}", response_model=schemas.TransactionResponse)
def update_transaction(
    tx_id: str,
    payload: schemas.TransactionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    tx = (
        db.query(models.Transaction)
        .filter(models.Transaction.id == tx_id, models.Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")

    tx.type = payload.type
    tx.amount = payload.amount
    tx.category = payload.category
    tx.date = payload.date
    tx.note = payload.note
    tx.icon = payload.icon

    db.commit()
    db.refresh(tx)
    return tx


@app.delete("/api/transactions/{tx_id}")
def delete_transaction(
    tx_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    tx = (
        db.query(models.Transaction)
        .filter(models.Transaction.id == tx_id, models.Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")

    db.delete(tx)
    db.commit()
    return {"message": "Transaksi berhasil dihapus"}


# ==================== ENDPOINT PROFIL (TERPROTEKSI JWT) ====================

@app.get("/api/profile", response_model=schemas.ProfileResponse)
def get_profile(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


@app.patch("/api/profile", response_model=schemas.ProfileResponse)
def update_profile(
    payload: schemas.ProfilePatch,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    data = payload.model_dump(exclude_unset=True)

    if "notif" in data and data["notif"] is not None:
        current_user.notif = {**current_user.notif, **data.pop("notif")}

    if "security" in data and data["security"] is not None:
        current_user.security = {**current_user.security, **data.pop("security")}

    for key, value in data.items():
        setattr(current_user, key, value)

    db.commit()
    db.refresh(current_user)
    return current_user

@app.get("/api/predictions", response_model=schemas.PredictionResponse)
def get_predictions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    transactions = (
        db.query(models.Transaction)
        .filter(models.Transaction.user_id == current_user.id)
        .order_by(models.Transaction.date.asc(), models.Transaction.time.asc())
        .all()
    )
    return predictor.run_prediction_pipeline(transactions)

# =====================================================================
# ENDPOINT ANGGARAN (BUDGETS)
# =====================================================================
@app.get("/api/budgets", response_model=list[schemas.BudgetResponse])
def get_budgets(
    month: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    query = db.query(models.Budget).filter(models.Budget.user_id == current_user.id)
    if month:
        query = query.filter(models.Budget.month == month)
    return query.order_by(models.Budget.id.asc()).all()


@app.post("/api/budgets", response_model=schemas.BudgetResponse)
def upsert_budget(
    payload: schemas.BudgetCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    existing = (
        db.query(models.Budget)
        .filter(
            models.Budget.user_id == current_user.id,
            models.Budget.category == payload.category,
            models.Budget.month == payload.month,
        )
        .first()
    )
    if existing:
        existing.amount = payload.amount
        db.commit()
        db.refresh(existing)
        return existing

    budget = models.Budget(
        user_id=current_user.id,
        category=payload.category,
        amount=payload.amount,
        month=payload.month,
    )
    db.add(budget)
    db.commit()
    db.refresh(budget)
    return budget


@app.delete("/api/budgets/{budget_id}")
def delete_budget(
    budget_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    budget = (
        db.query(models.Budget)
        .filter(
            models.Budget.id == budget_id,
            models.Budget.user_id == current_user.id,
        )
        .first()
    )
    if not budget:
        raise HTTPException(status_code=404, detail="Anggaran tidak ditemukan.")

    db.delete(budget)
    db.commit()
    return {"ok": True}


# =====================================================================
# ENDPOINT UBAH KATA SANDI (CHANGE PASSWORD)
# =====================================================================
@app.post("/api/auth/change-password")
def change_password(
    payload: schemas.ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    if hasattr(auth, "verify_password"):
        is_valid = auth.verify_password(payload.current_password, current_user.hashed_password)
    else:
        is_valid = bcrypt.checkpw(
            payload.current_password.encode("utf-8"),
            current_user.hashed_password.encode("utf-8"),
        )

    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kata sandi saat ini tidak sesuai.",
        )

    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kata sandi baru tidak boleh sama dengan kata sandi lama.",
        )

    if hasattr(auth, "get_password_hash"):
        new_hash = auth.get_password_hash(payload.new_password)
    elif hasattr(auth, "hash_password"):
        new_hash = auth.hash_password(payload.new_password)
    else:
        new_hash = bcrypt.hashpw(
            payload.new_password.encode("utf-8"),
            bcrypt.gensalt(),
        ).decode("utf-8")

    current_user.hashed_password = new_hash
    db.commit()
    return {"message": "Kata sandi berhasil diperbarui."}