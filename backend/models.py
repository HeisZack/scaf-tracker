from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    phone = Column(String(30), default="")
    birth = Column(String(20), default="")
    photo = Column(Text, nullable=True)
    language = Column(String(5), default="id")
    notif = Column(JSONB, nullable=False)
    security = Column(JSONB, nullable=False)


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(String(50), primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    type = Column(String(20), nullable=False)  # 'pemasukan' | 'pengeluaran'
    amount = Column(Integer, nullable=False)
    category = Column(String(50), nullable=False)
    date = Column(String(10), nullable=False)  # Format ISO: YYYY-MM-DD
    time = Column(String(5), nullable=False)   # Format: HH.MM
    note = Column(Text, default="")
    icon = Column(String(50), nullable=True)

class Budget(Base):
    __tablename__ = "budgets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category = Column(String, nullable=False)
    amount = Column(Integer, nullable=False)
    month = Column(String(7), nullable=False, index=True)  # Format: YYYY-MM