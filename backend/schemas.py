from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Schema Transaksi ---
TxType = Literal["pemasukan", "pengeluaran"]


class TransactionBase(BaseModel):
    type: TxType
    amount: int
    category: str
    date: str
    note: str = ""
    icon: Optional[str] = None

class TransactionCreate(TransactionBase):
    pass


class TransactionResponse(TransactionBase):
    id: str
    time: str

    model_config = ConfigDict(from_attributes=True)


# --- Schema Profil & Pengaturan ---
class NotifSettings(BaseModel):
    master: bool
    reminder: bool
    time: str
    budget: bool
    weekly: bool
    tips: bool


class NotifPatch(BaseModel):
    master: Optional[bool] = None
    reminder: Optional[bool] = None
    time: Optional[str] = None
    budget: Optional[bool] = None
    weekly: Optional[bool] = None
    tips: Optional[bool] = None


class SecuritySettings(BaseModel):
    twoStep: bool
    pin: bool
    pinLength: Literal[4, 6]
    biometric: bool
    autoLock: str


class SecurityPatch(BaseModel):
    twoStep: Optional[bool] = None
    pin: Optional[bool] = None
    pinLength: Optional[Literal[4, 6]] = None
    biometric: Optional[bool] = None
    autoLock: Optional[str] = None


class ProfileResponse(BaseModel):
    name: str
    email: str
    phone: str
    birth: str
    photo: Optional[str] = None
    language: Literal["id", "en"]
    notif: NotifSettings
    security: SecuritySettings

    model_config = ConfigDict(from_attributes=True)


class ProfilePatch(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    birth: Optional[str] = None
    photo: Optional[str] = None
    language: Optional[Literal["id", "en"]] = None
    notif: Optional[NotifPatch] = None
    security: Optional[SecurityPatch] = None


# --- Schema Autentikasi ---
class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1)
    email: EmailStr
    password: str = Field(..., min_length=6)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: ProfileResponse

class PredictionPoint(BaseModel):
    date: str
    label: str
    actual_balance: Optional[int] = None
    predicted_balance: int

class PredictionResponse(BaseModel):
    has_data: bool
    active_days: int
    month_label: str
    current_balance: int
    today_expense: int
    ema_expense: float
    safe_to_spend_limit: int
    status_peringatan: str
    slope: float
    zero_date_short: str
    zero_date_str: str
    mae_score: float
    chart_points: list[PredictionPoint] 

class BudgetCreate(BaseModel):
    category: str = Field(..., min_length=1, max_length=50)
    amount: int = Field(..., gt=0)
    month: str = Field(..., pattern=r"^\d{4}-\d{2}$")

class BudgetResponse(BaseModel):
    id: int
    category: str
    amount: int
    month: str

    model_config = ConfigDict(from_attributes=True)

class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8)