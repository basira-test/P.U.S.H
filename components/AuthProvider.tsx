"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import type { UserProfile } from "@/lib/auth";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  loading: boolean;
  unreadNotifications: number;
  /** اسم الجامعة التي يديرها مسؤول الجامعة (إن وُجد) */
  managedUniversityName: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  session: null,
  loading: true,
  unreadNotifications: 0,
  managedUniversityName: null,
  refreshProfile: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [managedUniversityName, setManagedUniversityName] = useState<string | null>(null);

  // آخر مستخدم حمّلنا ملفه الشخصي: يمنع إعادة استدعاء /api/me عند كل عودة للتبويب أو تجديد للرمز.
  const loadedUserIdRef = useRef<string | null>(null);

  const loadMe = useCallback(async (activeSession: Session | null) => {
    loadedUserIdRef.current = activeSession?.user?.id ?? null;
    if (!activeSession?.access_token) {
      setUser(null);
      setProfile(null);
      setUnreadNotifications(0);
      setLoading(false);
      return;
    }

    setUser(activeSession.user);
    try {
      const res = await fetch("/api/me", {
        headers: { Authorization: `Bearer ${activeSession.access_token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data.profile ?? null);
        setUnreadNotifications(Number(data.unreadNotifications ?? 0));
        setManagedUniversityName(data.managedUniversityName ?? null);
      } else {
        const { data: p } = await supabase
          .from("profiles")
          .select("id,email,full_name,avatar_url,role,phone,whatsapp,university_id,managed_university_id,profile_prompted_at")
          .eq("id", activeSession.user.id)
          .maybeSingle();
        setProfile(
          p ? ({ ...(p as object), onboarding_redirected_at: new Date(0).toISOString() } as UserProfile) : null
        );
      }
    } catch {
      // تجاهل الأخطاء المؤقتة
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session ?? null);
      loadMe(data.session ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (cancelled) return;
      // INITIAL_SESSION تُعالَج أعلاه عبر getSession (كانت تُسبب طلب /api/me مكررًا في كل تحميل صفحة).
      if (event === "INITIAL_SESSION") return;
      setSession(nextSession ?? null); // الرمز المحدَّث مطلوب لباقي المكوّنات
      // تجديد الرمز أو SIGNED_IN عند العودة للتبويب لنفس المستخدم لا يغيّر الملف الشخصي: لا داعي لطلب جديد.
      if (event === "TOKEN_REFRESHED") return;
      const nextUserId = nextSession?.user?.id ?? null;
      if (event === "SIGNED_IN" && nextUserId && nextUserId === loadedUserIdRef.current) return;
      loadMe(nextSession ?? null);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [loadMe]);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session ?? null);
    await loadMe(data.session ?? null);
  }, [loadMe]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setSession(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading,
        unreadNotifications,
        managedUniversityName,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
