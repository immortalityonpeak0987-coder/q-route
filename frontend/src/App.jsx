import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchPresets, solveClassical, solveQuantum } from "./api/qrouteApi";
import ComparisonScorecard from "./components/ComparisonScorecard";
import RouteMap from "./components/RouteMap";
import TopBar from "./components/TopBar";

const normalizeEdge = (a, b) => (a < b ? [a, b] : [b, a]);

const sameEdge = ([a1, b1], [a2, b2]) => {
  const [x1, y1] = normalizeEdge(a1, b1);
  const [x2, y2] = normalizeEdge(a2, b2);
  return x1 === x2 && y1 === y2;
};

export default function App() {
  const [presets, setPresets] = useState([]);
  const [selectedCity, setSelectedCity] = useState("");
  const [depot, setDepot] = useState(null);
  const [stops, setStops] = useState([]);
  const [blockedEdges, setBlockedEdges] = useState([]);
  const [selectedNodeId, setSelectedNodeId] = useState(null);

  const [classicalResult, setClassicalResult] = useState(null);
  const [quantumResult, setQuantumResult] = useState(null);
  const [isSolving, setIsSolving] = useState(false);
  const [error, setError] = useState("");
  const [fitKey, setFitKey] = useState(0);

  const activePreset = useMemo(
    () => presets.find((p) => p.city === selectedCity) ?? null,
    [presets, selectedCity]
  );

  const loadPresetState = useCallback((preset) => {
    if (!preset) return;
    setDepot(preset.depot);
    setStops(preset.stops);
    setBlockedEdges(preset.blocked_edges ?? []);
    setSelectedNodeId(null);
    setClassicalResult(null);
    setQuantumResult(null);
    setError("");
    setFitKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchPresets()
      .then((list) => {
        if (cancelled || list.length === 0) return;
        setPresets(list);
        setSelectedCity(list[0].city);
        loadPresetState(list[0]);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(`Failed to connect to backend (http://127.0.0.1:8000): ${err.message}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loadPresetState]);

  const handleSelectCity = (city) => {
    setSelectedCity(city);
    const preset = presets.find((p) => p.city === city);
    loadPresetState(preset);
  };

  const handleAddStop = useCallback(
    (lat, lng) => {
      if (stops.length >= 4) {
        setError("Maximum 4 stops allowed for the 16-qubit QAOA solver. Click Reset or Clear Stops.");
        return;
      }
      const nextNum =
        stops.reduce((max, s) => {
          const parsed = Number.parseInt(s.id.replace("S", ""), 10);
          return Number.isNaN(parsed) ? max : Math.max(max, parsed);
        }, 0) + 1;

      const newStop = {
        id: `S${nextNum}`,
        name: `Custom Stop ${nextNum}`,
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
      };

      setStops((prev) => [...prev, newStop]);
      setClassicalResult(null);
      setQuantumResult(null);
      setError("");
    },
    [stops]
  );

  const handleToggleEdge = useCallback((u, v) => {
    if (!u || !v || u === v) return;
    setBlockedEdges((prev) => {
      const exists = prev.some((edge) => sameEdge(edge, [u, v]));
      if (exists) {
        return prev.filter((edge) => !sameEdge(edge, [u, v]));
      }
      return [...prev, [u, v]];
    });
    setClassicalResult(null);
    setQuantumResult(null);
  }, []);

  const handleNodeClick = useCallback(
    (nodeId) => {
      if (!selectedNodeId) {
        setSelectedNodeId(nodeId);
        return;
      }
      if (selectedNodeId === nodeId) {
        setSelectedNodeId(null);
        return;
      }
      handleToggleEdge(selectedNodeId, nodeId);
      setSelectedNodeId(null);
    },
    [selectedNodeId, handleToggleEdge]
  );

  const handleClearStops = () => {
    setStops([]);
    setBlockedEdges([]);
    setSelectedNodeId(null);
    setClassicalResult(null);
    setQuantumResult(null);
    setError("");
  };

  const handleReset = () => {
    if (activePreset) {
      loadPresetState(activePreset);
    }
  };

  const handleCompare = async () => {
    if (!depot) return;
    setIsSolving(true);
    setError("");

    const payload = {
      depot: { lat: depot.lat, lng: depot.lng },
      stops,
      blocked_edges: blockedEdges,
    };

    try {
      const [classical, quantum] = await Promise.all([
        solveClassical(payload),
        solveQuantum(payload),
      ]);
      setClassicalResult(classical);
      setQuantumResult(quantum);
    } catch (err) {
      setError(err.message || "Failed to solve route.");
    } finally {
      setIsSolving(false);
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      <TopBar
        presets={presets}
        selectedCity={selectedCity}
        onSelectCity={handleSelectCity}
        onCompare={handleCompare}
        isSolving={isSolving}
        activeScenario={activePreset?.scenario}
      />

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <RouteMap
          depot={depot}
          stops={stops}
          blockedEdges={blockedEdges}
          classicalResult={classicalResult}
          quantumResult={quantumResult}
          selectedNodeId={selectedNodeId}
          fitKey={fitKey}
          onAddStop={handleAddStop}
          onNodeClick={handleNodeClick}
          onToggleEdge={handleToggleEdge}
          onClearSelection={() => setSelectedNodeId(null)}
          onClearStops={handleClearStops}
          onReset={handleReset}
        />

        <ComparisonScorecard
          depot={depot}
          classicalResult={classicalResult}
          quantumResult={quantumResult}
          isSolving={isSolving}
          error={error}
          stops={stops}
          blockedEdges={blockedEdges}
        />
      </main>
    </div>
  );
}
