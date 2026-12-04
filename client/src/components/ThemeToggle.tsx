import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

type ThemeToggleProps = {
  className?: string;
  withLabel?: boolean;
};

export default function ThemeToggle({ className = "", withLabel = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? "Cambiar a fondo claro" : "Cambiar a fondo oscuro";

  if (withLabel) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        className={`flex items-center justify-between border-b border-ivory/8 py-3.5 text-sm font-semibold uppercase tracking-[0.12em] text-ivory/85 ${className}`}
      >
        <span className="flex items-center gap-3">
          {isDark ? <Sun className="h-4 w-4 text-gold" /> : <Moon className="h-4 w-4 text-gold" />}
          {isDark ? "Fondo claro" : "Fondo oscuro"}
        </span>
        <span className="font-mono text-[10px] uppercase text-ivory/30">
          {isDark ? "off" : "on"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`flex h-10 w-10 items-center justify-center text-ivory/80 transition-colors hover:text-gold ${className}`}
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}
