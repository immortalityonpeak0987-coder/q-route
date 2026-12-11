import { Activity, Atom, MapPin, Play } from "lucide-react";

export default function TopBar({
  presets,
  selectedCity,
  onSelectCity,
  onCompare,
  isSolving,
  activeScenario,
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.2)]">
          <Atom className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold tracking-tight text-slate-100 sm:text-lg">
              Q-Route — Hybrid Quantum-Classical Rescue Router
            </h1>
            <span className="hidden items-center gap-1 rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-red-400 md:inline-flex">
              <Activity className="h-3 w-3 animate-pulse" />
              Dispatch Live
            </span>
          </div>
          {activeScenario && (
            <p className="text-xs text-slate-400">
              Active Incident: <span className="text-slate-200">{activeScenario}</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-400">
          <MapPin className="h-3.5 w-3.5 text-emerald-400" />
          <span className="font-medium uppercase tracking-wider">Preset</span>
          <select
            value={selectedCity}
            onChange={(e) => onSelectCity(e.target.value)}
            disabled={isSolving || presets.length === 0}
            className="bg-transparent font-semibold text-slate-100 outline-none disabled:opacity-50"
          >
            {presets.map((p) => (
              <option key={p.city} value={p.city} className="bg-slate-900 text-slate-100">
                {p.city}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={onCompare}
          disabled={isSolving || presets.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 shadow-[0_0_20px_rgba(20,184,166,0.35)] transition hover:from-emerald-400 hover:to-teal-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          {isSolving ? "Solving QAOA + Classical..." : "Compare Quantum vs. Classical"}
        </button>
      </div>
    </header>
  );
}
