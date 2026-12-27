import { useLocation } from "wouter";
import { setHomeView, useHomeView, type HomeView } from "@/lib/homeView";

const options: { value: HomeView; label: string }[] = [
  { value: "simple", label: "Simple" },
  { value: "pro", label: "Pro" },
];

/** Franja del inicio para elegir entre la página simple y la pro. */
export default function HomeViewSwitch() {
  const [location] = useLocation();
  const view = useHomeView();
  if (location !== "/") return null;
  return (
    <div className="relative z-[55] border-b border-ivory/10 bg-ink">
      <div className="container flex items-center justify-end gap-3 py-1.5">
        <span id="ver-pagina" className="text-sm font-bold text-ivory">
          Ver página
        </span>
        <div role="group" aria-labelledby="ver-pagina" className="flex rounded-[12px] border border-gold/50">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={view === option.value}
              onClick={() => setHomeView(option.value)}
              className={`h-11 min-w-[84px] rounded-[11px] px-4 text-sm font-extrabold transition-colors ${
                view === option.value ? "bg-gold text-on-gold" : "text-ivory hover:text-gold"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
