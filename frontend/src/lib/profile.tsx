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

export type Profile = {
  name: string;
  email: string;
  phone: string;
  birth: string; // ISO or ''
  photo: string | null;
  language: "id" | "en";
  notif: {
    master: boolean;
    reminder: boolean;
    time: string;
    budget: boolean;
    weekly: boolean;
    tips: boolean;
  };
  security: {
    twoStep: boolean;
    pin: boolean;
    pinLength: 4 | 6;
    biometric: boolean;
    autoLock: string;
  };
};

const INITIAL: Profile = {
  name: "Pengguna",
  email: "",
  phone: "",
  birth: "",
  photo: null,
  language: "id",
  notif: {
    master: true,
    reminder: true,
    time: "20:00",
    budget: true,
    weekly: true,
    tips: false,
  },
  security: {
    twoStep: false,
    pin: true,
    pinLength: 6,
    biometric: false,
    autoLock: "1 menit",
  },
};

type Store = {
  profile: Profile;
  update: (patch: Partial<Profile>) => Promise<void>;
  updateNotif: (patch: Partial<Profile["notif"]>) => Promise<void>;
  updateSecurity: (patch: Partial<Profile["security"]>) => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { token, logout } = useAuth();
  const [profile, setProfile] = useState<Profile>(INITIAL);

  useEffect(() => {
    if (!token) {
      setProfile(INITIAL);
      return;
    }

    let active = true;
    async function loadProfile() {
      try {
        const res = await fetch(`${API_BASE}/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          logout();
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: Profile = await res.json();
        if (active) setProfile(data);
      } catch (err) {
        console.error("Gagal memuat profil dari backend:", err);
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [token, logout]);

  const syncPatch = useCallback(
    async (body: Record<string, unknown>) => {
      if (!token) return;
      try {
        const res = await fetch(`${API_BASE}/profile`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const updated: Profile = await res.json();
        setProfile(updated);
      } catch (err) {
        console.error("Gagal menyimpan perubahan profil:", err);
      }
    },
    [token],
  );

  const update = useCallback(
    async (p: Partial<Profile>) => {
      setProfile((s) => ({ ...s, ...p }));
      await syncPatch(p);
    },
    [syncPatch],
  );

  const updateNotif = useCallback(
    async (p: Partial<Profile["notif"]>) => {
      setProfile((s) => ({ ...s, notif: { ...s.notif, ...p } }));
      await syncPatch({ notif: p });
    },
    [syncPatch],
  );

  const updateSecurity = useCallback(
    async (p: Partial<Profile["security"]>) => {
      setProfile((s) => ({ ...s, security: { ...s.security, ...p } }));
      await syncPatch({ security: p });
    },
    [syncPatch],
  );

  const value = useMemo(
    () => ({ profile, update, updateNotif, updateSecurity }),
    [profile, update, updateNotif, updateSecurity],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProfile() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useProfile must be used inside ProfileProvider");
  return v;
}

export const DEFAULT_AVATAR = "/assets/7085f.png";
export const formatTime = (t: string) => t.replace(":", ".");
