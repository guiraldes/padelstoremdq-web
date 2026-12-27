import { useSyncExternalStore } from "react";

/**
 * Tipo de inicio que ve cada persona: "pro" (el completo, con el que entran todos)
 * o "simple" (más corto, con las paletas primero). Se recuerda en ese navegador.
 * Se puede compartir con /?ver=simple o /?ver=pro.
 */
export type HomeView = "pro" | "simple";

const KEY = "padelmdq-inicio";
const DEFAULT_VIEW: HomeView = "pro";
const isView = (value: unknown): value is HomeView => value === "pro" || value === "simple";

function readInitial(): HomeView {
  if (typeof window === "undefined") return DEFAULT_VIEW;
  const fromUrl = new URLSearchParams(window.location.search).get("ver");
  if (isView(fromUrl)) {
    save(fromUrl);
    return fromUrl;
  }
  try {
    const stored = window.localStorage.getItem(KEY);
    return isView(stored) ? stored : DEFAULT_VIEW;
  } catch {
    return DEFAULT_VIEW;
  }
}

function save(view: HomeView) {
  try {
    window.localStorage.setItem(KEY, view);
  } catch {
    /* navegación privada: vale solo para esta visita */
  }
}

let current: HomeView = readInitial();
const listeners = new Set<() => void>();

export function setHomeView(view: HomeView) {
  if (view === current) return;
  current = view;
  save(view);
  listeners.forEach((listener) => listener());
  window.scrollTo({ top: 0, behavior: "auto" });
}

export function useHomeView(): HomeView {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => DEFAULT_VIEW,
  );
}
