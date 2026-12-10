"use client";

import { useState, type ReactNode } from "react";
import { apiRequest } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth.store";

/** Signs out everywhere: server session first (best effort), then local state, then a clean reload. */
export function useLogout() {
  const clearSession = useAuthStore((s) => s.clearSession);
  const [busy, setBusy] = useState(false);

  async function logout() {
    if (busy) return;
    setBusy(true);
    try {
      await apiRequest("/auth/logout", { method: "POST", skipAuthRetry: true });
    } catch {
      // Even if the server call fails the user must end up signed out locally.
    }
    clearSession();
    window.location.assign("/auth/login");
  }
  return { logout, busy };
}

export function LogoutButton({ className, children, onDone }: { className?: string; children?: ReactNode; onDone?: () => void }) {
  const { logout, busy } = useLogout();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        onDone?.();
        void logout();
      }}
      className={className}
    >
      {busy ? "Signing out…" : (children ?? "Log out")}
    </button>
  );
}
