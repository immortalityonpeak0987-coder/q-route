import itertools
import time
from typing import List

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

try:
    from .quantum_solver import (
        build_distance_matrix_with_mode,
        fetch_osrm_route_geometry,
        solve_quantum_qaoa,
    )
except ImportError:
    from quantum_solver import (
        build_distance_matrix_with_mode,
        fetch_osrm_route_geometry,
        solve_quantum_qaoa,
    )

app = FastAPI(title="Q-Route API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Location(BaseModel):
    lat: float
    lng: float


class Stop(Location):
    id: str
    name: str


class SolveRequest(BaseModel):
    depot: Location
    stops: List[Stop] = Field(..., max_length=5)
    blocked_edges: List[List[str]] = []


class SolveResponse(BaseModel):
    route_order: List[str]
    total_distance_km: float
    runtime_ms: float
    route_geometry: List[List[float]] = []
    routing_mode: str = "osrm"


class QuantumSolveResponse(SolveResponse):
    qubits_used: int
    circuit_depth: int
    shots: int


PRESETS = [
    {
        "city": "Delhi",
        "scenario": "Yamuna Flood & Ring Road Collapse",
        "depot": {"id": "depot", "name": "AIIMS Trauma Center", "lat": 28.5672, "lng": 77.2100},
        "stops": [
            {"id": "S1", "name": "Connaught Place", "lat": 28.6315, "lng": 77.2167},
            {"id": "S2", "name": "Chandni Chowk", "lat": 28.6506, "lng": 77.2303},
            {"id": "S3", "name": "Anand Vihar", "lat": 28.6469, "lng": 77.3160},
            {"id": "S4", "name": "Nehru Place", "lat": 28.5494, "lng": 77.2519},
        ],
        "blocked_edges": [["S1", "S2"]],
    },
    {
        "city": "Kolkata",
        "scenario": "Cyclone Waterlogging & Bridge Closure",
        "depot": {"id": "depot", "name": "SSKM Hospital", "lat": 22.5394, "lng": 88.3426},
        "stops": [
            {"id": "S1", "name": "Howrah Station", "lat": 22.5839, "lng": 88.3426},
            {"id": "S2", "name": "Park Street", "lat": 22.5519, "lng": 88.3532},
            {"id": "S3", "name": "Salt Lake Sector V", "lat": 22.5735, "lng": 88.4331},
            {"id": "S4", "name": "Dum Dum", "lat": 22.6226, "lng": 88.4197},
        ],
        "blocked_edges": [["S1", "S2"]],
    },
    {
        "city": "Haldia",
        "scenario": "Industrial Port Surge & NH-116 Blockade",
        "depot": {"id": "depot", "name": "Haldia SD Hospital", "lat": 22.0667, "lng": 88.0698},
        "stops": [
            {"id": "S1", "name": "Haldia Dock Complex", "lat": 22.0257, "lng": 88.0620},
            {"id": "S2", "name": "Durgachak", "lat": 22.0785, "lng": 88.1286},
            {"id": "S3", "name": "Ranichak", "lat": 22.0491, "lng": 88.0964},
            {"id": "S4", "name": "Township", "lat": 22.0558, "lng": 88.0752},
        ],
        "blocked_edges": [["depot", "S1"]],
    },
]


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Q-Route API"}


@app.get("/presets")
def get_presets():
    return {"presets": PRESETS}


@app.post("/solve/classical", response_model=SolveResponse)
def solve_classical(req: SolveRequest):
    start = time.perf_counter()
    ids = ["depot"] + [s.id for s in req.stops]
    coords = np.array(
        [[req.depot.lat, req.depot.lng]] + [[s.lat, s.lng] for s in req.stops],
        dtype=float,
    )
    dist, routing_mode = build_distance_matrix_with_mode(coords, ids, req.blocked_edges)

    best_tour = [0, 0]
    best_cost = float("inf")
    if req.stops:
        for perm in itertools.permutations(range(1, len(ids))):
            tour = (0, *perm, 0)
            cost = sum(dist[tour[k], tour[k + 1]] for k in range(len(tour) - 1))
            if cost < best_cost:
                best_cost = cost
                best_tour = list(tour)
    else:
        best_cost = 0.0

    ordered_lat_lng = [[float(coords[i, 0]), float(coords[i, 1])] for i in best_tour]
    route_geometry = fetch_osrm_route_geometry(ordered_lat_lng) if req.stops else ordered_lat_lng

    runtime_ms = round((time.perf_counter() - start) * 1000, 3)
    return SolveResponse(
        route_order=[ids[i] for i in best_tour],
        total_distance_km=round(float(best_cost), 3),
        runtime_ms=runtime_ms,
        route_geometry=route_geometry,
        routing_mode=routing_mode,
    )


@app.post("/solve/quantum", response_model=QuantumSolveResponse)
def solve_quantum(req: SolveRequest):
    if len(req.stops) > 4:
        raise HTTPException(
            status_code=400,
            detail="Quantum QAOA solver supports at most 4 stops (16 qubits).",
        )
    return solve_quantum_qaoa(req.depot, req.stops, req.blocked_edges)
