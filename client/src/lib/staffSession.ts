import { useEffect, useState } from "react";

export type StaffUser = { name: string; username: string; owner: boolean; permissions: string[] };

let cached: Promise<StaffUser | null> | null = null;

/** Usuario del equipo o visitante con sesión iniciada en este navegador (una consulta por visita). */
export function getStaffUser() {
  cached ??= fetch("/api/admin/session", { credentials: "include", cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { user?: StaffUser | null } | null) => data?.user ?? null)
    .catch(() => null);
  return cached;
}

export function useStaffUser() {
  const [user, setUser] = useState<StaffUser | null>(null);
  useEffect(() => {
    let alive = true;
    void getStaffUser().then((u) => alive && setUser(u));
    return () => {
      alive = false;
    };
  }, []);
  return user;
}

/** Cierra la sesión del equipo y la del cliente, limpia la pestaña y vuelve al inicio. */
export async function logoutEverywhere() {
  await Promise.all([
    fetch("/api/admin/logout", { method: "POST", credentials: "include" }).catch(() => undefined),
    fetch("/api/public/account/logout", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).catch(() => undefined),
  ]);
  try {
    sessionStorage.clear();
  } catch {
    /* sin almacenamiento */
  }
  window.location.replace("/");
}
