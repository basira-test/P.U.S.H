"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { authFetch } from "@/lib/authFetch";

// يسجّل زيارة واحدة لكل متصفح في اليوم (بتوقيت فلسطين)، مؤجّلة بعد اكتمال العرض الأولي حتى لا تبطّئ تحميل الصفحة.
export default function SiteVisitTracker() {
  const { loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (typeof window === "undefined") return;
    if (window.location.pathname.startsWith("/admin")) return;
    if (navigator.webdriver) return;

    let alreadyTracked = false;
    let key = "push-visit";
    try {
      const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Hebron" });
      key = `push-visit:${day}`;
      if (window.localStorage.getItem(key)) {
        alreadyTracked = true;
      } else {
        window.localStorage.setItem(key, "1");
      }
    } catch {
      // fallback إلى sessionStorage عند تعطيل localStorage
      try {
        if (window.sessionStorage.getItem(key)) {
          alreadyTracked = true;
        } else {
          window.sessionStorage.setItem(key, "1");
        }
      } catch {
        // تجاهل
      }
    }
    if (alreadyTracked) return;

    const timer = window.setTimeout(() => {
      authFetch("/api/visits", { method: "POST", keepalive: true }).catch(() => {});
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [loading]);

  return null;
}
