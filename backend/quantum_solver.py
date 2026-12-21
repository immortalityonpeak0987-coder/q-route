import json
import time
import urllib.request
from typing import Any, Dict, List, Sequence, Tuple

import numpy as np
from qiskit import QuantumCircuit, transpile
from qiskit.circuit import ParameterVector
from qiskit_aer import AerSimulator
from scipy.optimize import minimize

BLOCKED_PENALTY_KM = 10_000.0
OSRM_BASE_URL = "https://router.project-osrm.org"
OSRM_TIMEOUT_SEC = 4
OSRM_USER_AGENT = "Q-Route-Hackathon/1.0"

_OSRM_MATRIX_CACHE: Dict[Tuple[Tuple[float, float], ...], np.ndarray] = {}
_OSRM_GEOMETRY_CACHE: Dict[Tuple[Tuple[float, float], ...], List[List[float]]] = {}


def _get_field(obj: Any, key: str) -> Any:
    return obj[key] if isinstance(obj, dict) else getattr(obj, key)


def _compute_haversine_matrix(coords: np.ndarray) -> np.ndarray:
    """Compute pairwise Haversine distances (km) from [lat, lng] coordinates."""
    rad = np.radians(coords)
    lat = rad[:, 0:1]
    lng = rad[:, 1:2]
    dlat = lat - lat.T
    dlng = lng - lng.T
    a = np.sin(dlat / 2) ** 2 + np.cos(lat) * np.cos(lat.T) * np.sin(dlng / 2) ** 2
    return 6371.0 * 2 * np.arcsin(np.sqrt(np.clip(a, 0.0, 1.0)))


def _coord_cache_key(points: Sequence[Sequence[float]]) -> Tuple[Tuple[float, float], ...]:
    return tuple((round(float(p[0]), 6), round(float(p[1]), 6)) for p in points)


def _osrm_get_json(url: str) -> Dict[str, Any]:
    req = urllib.request.Request(url, headers={"User-Agent": OSRM_USER_AGENT})
    with urllib.request.urlopen(req, timeout=OSRM_TIMEOUT_SEC) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_osrm_distance_matrix(coords: np.ndarray) -> Tuple[np.ndarray, bool]:
    """Fetch driving distance matrix (km) from OSRM, falling back to Haversine."""
    n = len(coords)
    if n < 2:
        return np.zeros((n, n), dtype=float), True

    key = _coord_cache_key(coords)
    cached = _OSRM_MATRIX_CACHE.get(key)
    if cached is not None:
        return cached.copy(), True

    coord_str = ";".join(f"{float(lng):.6f},{float(lat):.6f}" for lat, lng in coords)
    url = f"{OSRM_BASE_URL}/table/v1/driving/{coord_str}?annotations=distance"
    try:
        data = _osrm_get_json(url)
        distances = data.get("distances")
        if data.get("code") != "Ok" or not distances or len(distances) != n:
            raise ValueError("Invalid OSRM table response")
        if any(len(row) != n or any(val is None for val in row) for row in distances):
            raise ValueError("Null or malformed entry in OSRM distance matrix")
        matrix = np.array(distances, dtype=float) / 1000.0
        _OSRM_MATRIX_CACHE[key] = matrix
        return matrix.copy(), True
    except Exception:
        return _compute_haversine_matrix(coords), False


def fetch_osrm_route_geometry(ordered_lat_lng: List[List[float]]) -> List[List[float]]:
    """Fetch Leaflet [lat, lng] road geometry from OSRM, falling back to straight segments."""
    if len(ordered_lat_lng) < 2:
        return [list(pt) for pt in ordered_lat_lng]

    key = _coord_cache_key(ordered_lat_lng)
    cached = _OSRM_GEOMETRY_CACHE.get(key)
    if cached is not None:
        return [list(pt) for pt in cached]

    coord_str = ";".join(f"{float(lng):.6f},{float(lat):.6f}" for lat, lng in ordered_lat_lng)
    url = f"{OSRM_BASE_URL}/route/v1/driving/{coord_str}?overview=full&geometries=geojson"
    try:
        data = _osrm_get_json(url)
        routes = data.get("routes")
        if data.get("code") != "Ok" or not routes:
            raise ValueError("Invalid OSRM route response")
        coords_geojson = routes[0].get("geometry", {}).get("coordinates", [])
        if len(coords_geojson) < 2:
            raise ValueError("Empty OSRM route geometry")
        geometry = [[float(pt[1]), float(pt[0])] for pt in coords_geojson]
        _OSRM_GEOMETRY_CACHE[key] = geometry
        return [list(pt) for pt in geometry]
    except Exception:
        return [list(pt) for pt in ordered_lat_lng]


def build_distance_matrix_with_mode(
    coords: np.ndarray, ids: List[str], blocked_edges: List[List[str]]
) -> Tuple[np.ndarray, str]:
    """Compute pairwise road distances (OSRM with Haversine fallback) plus blocked penalties."""
    dist, used_osrm = fetch_osrm_distance_matrix(coords)
    routing_mode = "osrm" if used_osrm else "haversine_fallback"

    idx_map: Dict[str, int] = {node_id: i for i, node_id in enumerate(ids)}
    for edge in blocked_edges:
        if len(edge) != 2:
            continue
        u, v = edge
        if u in idx_map and v in idx_map:
            i, j = idx_map[u], idx_map[v]
            dist[i, j] += BLOCKED_PENALTY_KM
            dist[j, i] += BLOCKED_PENALTY_KM
    return dist, routing_mode


def build_distance_matrix(
    coords: np.ndarray, ids: List[str], blocked_edges: List[List[str]]
) -> np.ndarray:
    """Compute pairwise road distances (km) with penalties for blocked edges."""
    dist, _ = build_distance_matrix_with_mode(coords, ids, blocked_edges)
    return dist


def _build_tsp_ising(
    dist: np.ndarray, n_stops: int
) -> Tuple[np.ndarray, Dict[Tuple[int, int], float]]:
    """Build linear (h) and quadratic (J) Ising Z coefficients for N-stop TSP."""
    n_qubits = n_stops * n_stops

    # Normalize distances so QAOA energy scales stay well-conditioned.
    normal_mask = dist < BLOCKED_PENALTY_KM
    max_normal = float(np.max(dist[normal_mask])) if np.any(normal_mask) else 1.0
    scale = max(max_normal, 1e-6)
    scaled_dist = np.where(normal_mask, dist / scale, 6.0)
    penalty = 8.0

    linear = np.zeros(n_qubits, dtype=float)
    quad: Dict[Tuple[int, int], float] = {}

    def add_quad(u: int, v: int, coeff: float) -> None:
        if u == v:
            linear[u] += coeff
            return
        a, b = (u, v) if u < v else (v, u)
        quad[(a, b)] = quad.get((a, b), 0.0) + coeff

    def q_idx(stop_i: int, slot_t: int) -> int:
        return stop_i * n_stops + slot_t

    # Constraint 1: each stop visited exactly once: P * (sum_t x_{i,t} - 1)^2
    for i in range(n_stops):
        for t in range(n_stops):
            linear[q_idx(i, t)] -= penalty
            for t2 in range(t + 1, n_stops):
                add_quad(q_idx(i, t), q_idx(i, t2), 2.0 * penalty)

    # Constraint 2: each time slot has exactly one stop: P * (sum_i x_{i,t} - 1)^2
    for t in range(n_stops):
        for i in range(n_stops):
            linear[q_idx(i, t)] -= penalty
            for i2 in range(i + 1, n_stops):
                add_quad(q_idx(i, t), q_idx(i2, t), 2.0 * penalty)

    # Objective: depot -> first stop, stop -> stop, last stop -> depot
    for i in range(n_stops):
        linear[q_idx(i, 0)] += float(scaled_dist[0, i + 1])
        linear[q_idx(i, n_stops - 1)] += float(scaled_dist[i + 1, 0])

    for t in range(n_stops - 1):
        for i in range(n_stops):
            for j in range(n_stops):
                if i != j:
                    add_quad(q_idx(i, t), q_idx(j, t + 1), float(scaled_dist[i + 1, j + 1]))

    # Map QUBO x_a = (1 - Z_a) / 2 to Ising Z coefficients h_a and J_{ab}.
    h = -0.5 * linear
    j_couplings: Dict[Tuple[int, int], float] = {}
    for (a, b), q_ab in quad.items():
        if abs(q_ab) < 1e-12:
            continue
        h[a] -= 0.25 * q_ab
        h[b] -= 0.25 * q_ab
        j_couplings[(a, b)] = 0.25 * q_ab

    return h, j_couplings


def _build_qaoa_circuit(
    n_qubits: int,
    h: np.ndarray,
    j_couplings: Dict[Tuple[int, int], float],
    layers: int = 1,
) -> Tuple[QuantumCircuit, ParameterVector, ParameterVector]:
    """Build a parameterized QAOA QuantumCircuit with measurements."""
    gamma = ParameterVector("gamma", layers)
    beta = ParameterVector("beta", layers)
    qc = QuantumCircuit(n_qubits)
    qc.h(range(n_qubits))

    for layer in range(layers):
        for q, coeff in enumerate(h):
            if abs(coeff) > 1e-12:
                qc.rz(2.0 * float(coeff) * gamma[layer], q)
        for (a, b), coeff in j_couplings.items():
            if abs(coeff) > 1e-12:
                qc.rzz(2.0 * float(coeff) * gamma[layer], a, b)
        for q in range(n_qubits):
            qc.rx(2.0 * beta[layer], q)

    qc.measure_all()
    return qc, gamma, beta


def _bitstring_cost(bits_le: str, h: np.ndarray, j_couplings: Dict[Tuple[int, int], float]) -> float:
    """Evaluate Ising energy for a little-endian bitstring (q_0 at index 0)."""
    z = np.array([1.0 if ch == "0" else -1.0 for ch in bits_le], dtype=float)
    energy = float(np.dot(h, z))
    for (a, b), coeff in j_couplings.items():
        energy += coeff * z[a] * z[b]
    return energy


def _decode_valid_tour(bits_le: str, n_stops: int) -> List[int] | None:
    """Return [0, stop_idx..., 0] if bits_le encodes a valid permutation, else None."""
    if len(bits_le) != n_stops * n_stops:
        return None
    grid = np.array([int(ch) for ch in bits_le], dtype=int).reshape((n_stops, n_stops))
    if not (np.all(grid.sum(axis=0) == 1) and np.all(grid.sum(axis=1) == 1)):
        return None
    tour = [0]
    for t in range(n_stops):
        stop_i = int(np.argmax(grid[:, t]))
        tour.append(stop_i + 1)
    tour.append(0)
    return tour


def _repair_tour(bits_le: str, n_stops: int, dist: np.ndarray) -> List[int]:
    """Greedily repair an invalid bitstring into a valid tour, avoiding blocked edges."""
    if len(bits_le) != n_stops * n_stops:
        grid = np.zeros((n_stops, n_stops), dtype=int)
    else:
        grid = np.array([int(ch) for ch in bits_le], dtype=int).reshape((n_stops, n_stops))
    assigned: List[int | None] = [None] * n_stops
    used_stops = set()

    for t in range(n_stops):
        candidates = [i for i in range(n_stops) if grid[i, t] == 1 and i not in used_stops]
        if len(candidates) == 1:
            cand = candidates[0]
            # Avoid locking an assignment that immediately forces a blocked edge.
            if t == 0 and dist[0, cand + 1] >= BLOCKED_PENALTY_KM:
                continue
            if t == n_stops - 1 and dist[cand + 1, 0] >= BLOCKED_PENALTY_KM:
                continue
            if t > 0 and assigned[t - 1] is not None and dist[assigned[t - 1] + 1, cand + 1] >= BLOCKED_PENALTY_KM:
                continue
            assigned[t] = cand
            used_stops.add(cand)

    remaining = [i for i in range(n_stops) if i not in used_stops]
    for t in range(n_stops):
        if assigned[t] is None:
            prev_node = 0 if t == 0 else assigned[t - 1] + 1
            next_node = 0 if t == n_stops - 1 else (assigned[t + 1] + 1 if assigned[t + 1] is not None else None)
            best_stop = min(
                remaining,
                key=lambda i: dist[prev_node, i + 1] + (dist[i + 1, next_node] if next_node is not None else 0.0),
            )
            assigned[t] = best_stop
            remaining.remove(best_stop)

    return [0] + [i + 1 for i in assigned if i is not None] + [0]


def _tour_distance(tour: Sequence[int], dist: np.ndarray) -> float:
    return float(sum(dist[tour[k], tour[k + 1]] for k in range(len(tour) - 1)))


def solve_quantum_qaoa(
    depot: Any, stops: Sequence[Any], blocked_edges: List[List[str]]
) -> Dict[str, Any]:
    """Solve the TSP/VRP instance using a QAOA circuit on Qiskit AerSimulator."""
    start = time.perf_counter()
    n_stops = len(stops)
    if n_stops > 4:
        raise ValueError("Quantum QAOA solver supports at most 4 stops (16 qubits).")

    ids = ["depot"] + [_get_field(s, "id") for s in stops]
    coords = np.array(
        [[_get_field(depot, "lat"), _get_field(depot, "lng")]]
        + [[_get_field(s, "lat"), _get_field(s, "lng")] for s in stops],
        dtype=float,
    )
    dist, routing_mode = build_distance_matrix_with_mode(coords, ids, blocked_edges)

    if n_stops == 0:
        depot_pt = [float(coords[0, 0]), float(coords[0, 1])]
        runtime_ms = round((time.perf_counter() - start) * 1000, 3)
        return {
            "route_order": ["depot", "depot"],
            "total_distance_km": 0.0,
            "runtime_ms": runtime_ms,
            "route_geometry": [depot_pt, list(depot_pt)],
            "routing_mode": routing_mode,
            "qubits_used": 0,
            "circuit_depth": 0,
            "shots": 0,
        }

    if n_stops == 1:
        tour = [0, 1, 0]
        ordered_lat_lng = [[float(coords[i, 0]), float(coords[i, 1])] for i in tour]
        route_geometry = fetch_osrm_route_geometry(ordered_lat_lng)
        runtime_ms = round((time.perf_counter() - start) * 1000, 3)
        return {
            "route_order": [ids[i] for i in tour],
            "total_distance_km": round(_tour_distance(tour, dist), 3),
            "runtime_ms": runtime_ms,
            "route_geometry": route_geometry,
            "routing_mode": routing_mode,
            "qubits_used": 1,
            "circuit_depth": 1,
            "shots": 1,
        }

    n_qubits = n_stops * n_stops
    layers = 1
    opt_shots = 256
    final_shots = 1024

    h, j_couplings = _build_tsp_ising(dist, n_stops)
    qc, gamma, beta = _build_qaoa_circuit(n_qubits, h, j_couplings, layers=layers)

    simulator = AerSimulator()
    transpiled = transpile(qc, simulator, optimization_level=1)
    circuit_depth = int(transpiled.depth())

    def objective(params: np.ndarray) -> float:
        bound = transpiled.assign_parameters(
            {gamma: params[:layers], beta: params[layers:]}
        )
        counts = simulator.run(bound, shots=opt_shots).result().get_counts()
        total_energy = 0.0
        for bitstring, count in counts.items():
            total_energy += count * _bitstring_cost(bitstring[::-1], h, j_couplings)
        return total_energy / opt_shots

    init_params = np.array([0.4] * layers + [0.4] * layers, dtype=float)
    res = minimize(
        objective,
        init_params,
        method="COBYLA",
        options={"maxiter": 20, "rhobeg": 0.3},
    )

    opt_bound = transpiled.assign_parameters(
        {gamma: res.x[:layers], beta: res.x[layers:]}
    )
    final_counts = simulator.run(opt_bound, shots=final_shots).result().get_counts()
    sorted_counts = sorted(final_counts.items(), key=lambda kv: kv[1], reverse=True)

    chosen_tour: List[int] | None = None
    for bitstring, _ in sorted_counts:
        decoded = _decode_valid_tour(bitstring[::-1], n_stops)
        if decoded is not None:
            chosen_tour = decoded
            break

    if chosen_tour is None:
        # Fallback: repair top sampled bitstrings and pick the lowest-distance feasible tour.
        candidates = [
            _repair_tour(bitstring[::-1], n_stops, dist)
            for bitstring, _ in sorted_counts[:8]
        ]
        chosen_tour = min(candidates, key=lambda t: _tour_distance(t, dist))

    total_distance_km = round(_tour_distance(chosen_tour, dist), 3)
    ordered_lat_lng = [[float(coords[i, 0]), float(coords[i, 1])] for i in chosen_tour]
    route_geometry = fetch_osrm_route_geometry(ordered_lat_lng)
    runtime_ms = round((time.perf_counter() - start) * 1000, 3)
    return {
        "route_order": [ids[i] for i in chosen_tour],
        "total_distance_km": total_distance_km,
        "runtime_ms": runtime_ms,
        "route_geometry": route_geometry,
        "routing_mode": routing_mode,
        "qubits_used": n_qubits,
        "circuit_depth": circuit_depth,
        "shots": final_shots,
    }
