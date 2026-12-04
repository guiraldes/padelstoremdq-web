import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const KEY = "padelmdq-admin-theme";
type Theme = "dark" | "light";

function readTheme(): Theme {
  try {
    return window.localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** Aplica el tema guardado apenas carga el panel (antes de dibujar). */
export function applyStoredTheme() {
  document.documentElement.classList.toggle("light", readTheme() === "light");
}

export default function ThemeSwitch({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    try {
      window.localStorage.setItem(KEY, theme);
    } catch {
      /* sin almacenamiento: el cambio dura hasta cerrar la pestaña */
    }
  }, [theme]);

  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className={`btn btn-ghost ${className}`}
      onClick={() => setTheme(next)}
      aria-label={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
    >
      {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
      {theme === "dark" ? "Modo claro" : "Modo oscuro"}
    </button>
  );
}
