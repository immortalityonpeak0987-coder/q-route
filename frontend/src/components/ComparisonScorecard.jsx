import { AlertTriangle, Cpu, Gauge, GitCompare, Route, Sparkles, Timer } from "lucide-react";

function computeOptimalityMatch(classical, quantum) {
  if (!classical || !quantum) return null;
  if (classical.total_distance_km === 0 && quantum.total_distance_km === 0) {
    return "100.0%";
  }
  if (quantum.total_distance_km <= 0) return "—";
  const pct = Math.min(100, (classical.total_distance_km / quantum.total_distance_km) * 100);
  return `${pct.toFixed(1)}%`;
}

function formatRouteOrder(order) {
  if (!order || order.length === 0) return "—";
  return order.map((id) => (id === "depot" ? "H" : id)).join(" → ");
}

function MetricRow({ icon: Icon, label, classicalVal, quantumVal, highlightQuantum = false }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <Icon className="h-3.5 w-3.5 text-slate-500" />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded border border-blue-500/20 bg-blue-500/5 px-2.5 py-1.5">
          <div className="text-[10px] font-medium uppercase text-blue-400">Classical</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-slate-100">{classicalVal}</div>
        </div>
        <div
          className={`rounded border px-2.5 py-1.5 ${
            highlightQuantum
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-teal-500/20 bg-teal-500/5"
          }`}
        >
          <div className="text-[10px] font-medium uppercase text-teal-400">Quantum QAOA</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-emerald-200">{quantumVal}</div>
        </div>
      </div>
    </div>
  );
}

export default function ComparisonScorecard({
  classicalResult,
  quantumResult,
  isSolving,
  error,
  stops,
  blockedEdges,
}) {
  const optimalityMatch = computeOptimalityMatch(classicalResult, quantumResult);

  return (
    <aside className="flex w-full shrink-0 flex-col border-t border-slate-800 bg-slate-900/95 lg:w-[400px] lg:border-l lg:border-t-0">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
            Live Comparison Scorecard
          </h2>
        </div>
        {isSolving && (
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
            Running...
          </span>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Optimality Match Banner */}
        <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-slate-900 to-blue-500/10 p-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              Optimality Match %
            </div>
            <div className="font-mono text-2xl font-extrabold text-emerald-400">
              {optimalityMatch ?? "—"}
            </div>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Ratio of exact Classical tour distance to QAOA circuit tour distance.
          </p>
        </div>

        {/* Side-by-side Metrics */}
        <MetricRow
          icon={Route}
          label="Total Distance (km)"
          classicalVal={classicalResult ? `${classicalResult.total_distance_km.toFixed(2)} km` : "—"}
          quantumVal={quantumResult ? `${quantumResult.total_distance_km.toFixed(2)} km` : "—"}
          highlightQuantum={
            Boolean(classicalResult && quantumResult) &&
            quantumResult.total_distance_km <= classicalResult.total_distance_km
          }
        />

        <MetricRow
          icon={Timer}
          label="Runtime (ms)"
          classicalVal={classicalResult ? `${classicalResult.runtime_ms.toFixed(2)} ms` : "—"}
          quantumVal={quantumResult ? `${quantumResult.runtime_ms.toFixed(2)} ms` : "—"}
        />

        <MetricRow
          icon={Cpu}
          label="Qubits Used"
          classicalVal="0 (Exact)"
          quantumVal={quantumResult ? `${quantumResult.qubits_used} qubits` : "—"}
        />

        <MetricRow
          icon={Gauge}
          label="Circuit Depth"
          classicalVal="N/A"
          quantumVal={quantumResult ? `${quantumResult.circuit_depth}` : "—"}
        />

        {/* Route Order */}
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Route Order
          </div>
          <div className="space-y-2 text-xs">
            <div className="rounded border border-blue-500/25 bg-blue-500/5 p-2">
              <div className="mb-0.5 text-[10px] font-semibold uppercase text-blue-400">
                Classical (Blue Dashed)
              </div>
              <div className="font-mono font-semibold text-slate-100">
                {formatRouteOrder(classicalResult?.route_order)}
              </div>
            </div>
            <div className="rounded border border-teal-500/25 bg-teal-500/5 p-2">
              <div className="mb-0.5 text-[10px] font-semibold uppercase text-teal-400">
                Quantum QAOA (Teal Glow)
              </div>
              <div className="font-mono font-semibold text-emerald-200">
                {formatRouteOrder(quantumResult?.route_order)}
              </div>
            </div>
          </div>
        </div>

        {/* Active Stops & Blocked Edges Summary */}
        <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 text-xs">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Dispatch Nodes ({stops.length}/4)</span>
            <span className="text-red-400">{blockedEdges.length} blocked</span>
          </div>
          {stops.length === 0 ? (
            <p className="text-slate-500">Click anywhere on the map to place emergency stops.</p>
          ) : (
            <ul className="space-y-1 text-slate-300">
              {stops.map((s, i) => (
                <li key={s.id} className="flex items-center justify-between font-mono text-[11px]">
                  <span>
                    <strong className="text-sky-400">{i + 1}.</strong> {s.name} ({s.id})
                  </span>
                  <span className="text-slate-500">
                    {s.lat.toFixed(3)}, {s.lng.toFixed(3)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
