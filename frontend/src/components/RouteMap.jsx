import { useEffect, useRef } from "react";
import L from "leaflet";
import { Ban, PlusCircle, RotateCcw, Trash2, X } from "lucide-react";

const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function createDepotIcon(isSelected) {
  return L.divIcon({
    className: "",
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `
      <div style="
        width:34px;height:34px;border-radius:10px;
        background:linear-gradient(135deg,#059669,#dc2626);
        border:2px solid ${isSelected ? "#fbbf24" : "#f8fafc"};
        box-shadow:0 0 14px rgba(16,185,129,0.65);
        display:flex;align-items:center;justify-content:center;
        color:#fff;font-weight:800;font-size:14px;cursor:pointer;
      ">H</div>
    `,
  });
}

function createStopIcon(number, isSelected) {
  return L.divIcon({
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="
        width:28px;height:28px;border-radius:9999px;
        background:${isSelected ? "#f59e0b" : "#1e293b"};
        border:2.5px solid ${isSelected ? "#fef08a" : "#38bdf8"};
        box-shadow:0 0 12px ${isSelected ? "rgba(245,158,11,0.8)" : "rgba(56,189,248,0.45)"};
        display:flex;align-items:center;justify-content:center;
        color:${isSelected ? "#020617" : "#f8fafc"};
        font-weight:800;font-size:12px;cursor:pointer;
      ">${number}</div>
    `,
  });
}

function createBlockedXIcon() {
  return L.divIcon({
    className: "",
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `
      <div style="
        width:22px;height:22px;border-radius:9999px;
        background:#7f1d1d;border:1.5px solid #ef4444;
        box-shadow:0 0 10px rgba(239,68,68,0.75);
        display:flex;align-items:center;justify-content:center;
        color:#fecaca;font-weight:900;font-size:12px;line-height:1;cursor:pointer;
      ">✕</div>
    `,
  });
}

export default function RouteMap({
  depot,
  stops,
  blockedEdges,
  classicalResult,
  quantumResult,
  selectedNodeId,
  fitKey,
  onAddStop,
  onNodeClick,
  onToggleEdge,
  onClearSelection,
  onClearStops,
  onReset,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef(null);
  const callbacksRef = useRef({});

  callbacksRef.current = { onAddStop, onNodeClick, onToggleEdge };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [28.6139, 77.209],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      callbacksRef.current.onAddStop?.(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    layersRef.current = layerGroup;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Fit bounds when preset changes or Reset is pressed
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !depot) return;
    const pts = [[depot.lat, depot.lng], ...stops.map((s) => [s.lat, s.lng])];
    if (pts.length === 1) {
      map.setView(pts[0], 13);
    } else {
      map.fitBounds(pts, { padding: [55, 55], maxZoom: 14 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  // Render nodes, edges, blocked roads, and solved routes
  useEffect(() => {
    const group = layersRef.current;
    if (!group || !depot) return;

    group.clearLayers();

    const nodeMap = new Map();
    nodeMap.set("depot", { id: "depot", name: depot.name || "Hospital Depot", lat: depot.lat, lng: depot.lng });
    stops.forEach((s) => nodeMap.set(s.id, s));

    const blockedSet = new Set(blockedEdges.map(([u, v]) => edgeKey(u, v)));
    const allNodes = Array.from(nodeMap.values());

    // 1. Clickable road segments between all node pairs (non-blocked)
    for (let i = 0; i < allNodes.length; i++) {
      for (let j = i + 1; j < allNodes.length; j++) {
        const u = allNodes[i];
        const v = allNodes[j];
        if (blockedSet.has(edgeKey(u.id, v.id))) continue;

        const road = L.polyline(
          [
            [u.lat, u.lng],
            [v.lat, v.lng],
          ],
          {
            color: "#64748b",
            weight: 2,
            opacity: 0.25,
          }
        );

        road.on("mouseover", () => road.setStyle({ color: "#f59e0b", opacity: 0.85, weight: 3 }));
        road.on("mouseout", () => road.setStyle({ color: "#64748b", opacity: 0.25, weight: 2 }));
        road.on("click", (ev) => {
          L.DomEvent.stopPropagation(ev);
          callbacksRef.current.onToggleEdge?.(u.id, v.id);
        });
        road.bindTooltip(`Click to block road: ${u.id} ↔ ${v.id}`, { sticky: true });
        road.addTo(group);
      }
    }

    // 2. Quantum QAOA route (glowing teal/emerald solid polyline; drawn first so Classical dashes stay visible on overlap)
    if (quantumResult?.route_order?.length > 1) {
      const fallbackCoords = quantumResult.route_order
        .map((id) => nodeMap.get(id))
        .filter(Boolean)
        .map((n) => [n.lat, n.lng]);
      const coords =
        quantumResult.route_geometry?.length > 1
          ? quantumResult.route_geometry
          : fallbackCoords;

      if (coords.length > 1) {
        L.polyline(coords, {
          color: "#10b981",
          weight: 10,
          opacity: 0.28,
          interactive: false,
        }).addTo(group);

        L.polyline(coords, {
          color: "#2dd4bf",
          weight: 5,
          opacity: 0.95,
          className: "qroute-glow-line",
          interactive: false,
        }).addTo(group);
      }
    }

    // 3. Classical route (blue dashed polyline drawn above Quantum so both remain visible when identical)
    if (classicalResult?.route_order?.length > 1) {
      const fallbackCoords = classicalResult.route_order
        .map((id) => nodeMap.get(id))
        .filter(Boolean)
        .map((n) => [n.lat, n.lng]);
      const coords =
        classicalResult.route_geometry?.length > 1
          ? classicalResult.route_geometry
          : fallbackCoords;

      if (coords.length > 1) {
        L.polyline(coords, {
          color: "#3b82f6",
          weight: 3,
          opacity: 0.95,
          dashArray: "8 10",
          interactive: false,
        }).addTo(group);
      }
    }

    // 4. Blocked roads (red dashed X lines)
    blockedEdges.forEach(([uId, vId]) => {
      const u = nodeMap.get(uId);
      const v = nodeMap.get(vId);
      if (!u || !v) return;

      const blockedLine = L.polyline(
        [
          [u.lat, u.lng],
          [v.lat, v.lng],
        ],
        {
          color: "#ef4444",
          weight: 3.5,
          dashArray: "7 7",
          opacity: 0.95,
        }
      );

      blockedLine.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        callbacksRef.current.onToggleEdge?.(uId, vId);
      });
      blockedLine.bindTooltip(`Blocked Road (${uId} ↔ ${vId}) — Click to unblock`, { sticky: true });
      blockedLine.addTo(group);

      const midLat = (u.lat + v.lat) / 2;
      const midLng = (u.lng + v.lng) / 2;
      const xMarker = L.marker([midLat, midLng], { icon: createBlockedXIcon() });
      xMarker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        callbacksRef.current.onToggleEdge?.(uId, vId);
      });
      xMarker.bindTooltip(`Unblock ${uId} ↔ ${vId}`);
      xMarker.addTo(group);
    });

    // 5. Hospital Depot marker
    const depotMarker = L.marker([depot.lat, depot.lng], {
      icon: createDepotIcon(selectedNodeId === "depot"),
      zIndexOffset: 500,
    });
    depotMarker.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      callbacksRef.current.onNodeClick?.("depot");
    });
    depotMarker.bindTooltip(`Hospital Depot: ${depot.name} (click to block road)`);
    depotMarker.addTo(group);

    // 6. Emergency Stop markers
    stops.forEach((stop, index) => {
      const marker = L.marker([stop.lat, stop.lng], {
        icon: createStopIcon(index + 1, selectedNodeId === stop.id),
        zIndexOffset: 400,
      });
      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        callbacksRef.current.onNodeClick?.(stop.id);
      });
      marker.bindTooltip(`${stop.id}: ${stop.name} (click to toggle road block)`);
      marker.addTo(group);
    });
  }, [depot, stops, blockedEdges, classicalResult, quantumResult, selectedNodeId]);

  return (
    <div className="qroute-dark-map relative flex h-full min-h-[480px] flex-1 flex-col overflow-hidden bg-slate-950">
      {/* Top Map Toolbar */}
      <div className="z-[500] flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-900/90 px-4 py-2 text-xs backdrop-blur">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <PlusCircle className="h-3.5 w-3.5 text-sky-400" />
            Stops:{" "}
            <strong className={stops.length >= 4 ? "text-amber-400" : "text-slate-100"}>
              {stops.length}/4
            </strong>
            <span className="hidden text-slate-500 sm:inline">
              {stops.length < 4 ? "— Click map to add stop" : "— Max 4 stops (16 qubits)"}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 font-medium">
            <Ban className="h-3.5 w-3.5 text-red-400" />
            Blocked: <strong className="text-red-300">{blockedEdges.length}</strong>
          </span>

          {selectedNodeId && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">
              Select 2nd stop/depot to toggle road from <strong>{selectedNodeId}</strong>
              <button
                type="button"
                onClick={onClearSelection}
                className="ml-1 rounded p-0.5 hover:bg-amber-500/20"
                aria-label="Cancel road selection"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClearStops}
            disabled={stops.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Stops
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-100 transition hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Leaflet Canvas */}
      <div ref={containerRef} className="h-full w-full flex-1 cursor-crosshair" />

      {/* Clean Map Legend */}
      <div className="pointer-events-auto absolute bottom-4 left-4 z-[500] rounded-xl border border-slate-700/80 bg-slate-900/90 p-3 text-xs shadow-xl backdrop-blur">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Dispatch Legend
        </div>
        <div className="grid grid-cols-1 gap-1.5 text-slate-200">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-gradient-to-br from-emerald-600 to-red-600 text-[9px] font-bold text-white ring-1 ring-white/70">
              H
            </span>
            <span>Hospital Depot</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-sky-400 bg-slate-800 text-[9px] font-bold text-white">
              1
            </span>
            <span>Emergency Stop (click pair to block)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex w-5 items-center justify-center border-t-2 border-dashed border-red-500 text-[9px] font-black text-red-400">
              ✕
            </span>
            <span>Blocked Road (click edge to toggle)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-5 border-t-2 border-dashed border-blue-500" />
            <span>Classical Route</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-5 border-t-[3px] border-teal-400 shadow-[0_0_8px_#2dd4bf]" />
            <span>Quantum QAOA Route</span>
          </div>
        </div>
      </div>
    </div>
  );
}
