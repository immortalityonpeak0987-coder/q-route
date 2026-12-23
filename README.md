<div align="center">

# Q-Route

**Hybrid Quantum-Classical Emergency Rescue Router**

<p>
  <img src="https://img.shields.io/badge/Track-Quantum%20Computing-7C3AED?style=flat-square" alt="Track: Quantum Computing" />
  <img src="https://img.shields.io/badge/UNIVION-Chronos%20De%20Novo-0EA5E9?style=flat-square" alt="UNIVION Chronos De Novo" />
  <img src="https://img.shields.io/badge/License-MIT-22C55E?style=flat-square" alt="License: MIT" />
</p>

</div>

## What Q-Route Does

During floods, bridge closures, or road blockades, emergency ambulances need a fast, safe loop connecting a hospital depot to multiple rescue points without hitting blocked roads.

**Q-Route** is a web app that plans these rescue routes on real city maps (**Delhi, Kolkata, and Haldia**). You can click any road on the map to mark it as blocked, and Q-Route instantly reroutes the ambulance over live **OpenStreetMap/OSRM** driving roads.

Under the hood, it solves the same routing problem using two engines side-by-side:
1. A **Classical Exact Solver** (ground-truth shortest loop).
2. A **Quantum QAOA Solver** running on **Qiskit Aer** ($N^2$ qubits, up to 4 stops = 16 qubits).

Because ambulance dispatchers don't need quantum jargon, the UI splits cleanly into two tabs:
- **Dispatch View:** Plain stop order, real road distance, ETA, and bypassed roadblocks.
- **Quantum Lab:** Full side-by-side telemetry (qubits, circuit depth, runtime, and optimality match) for engineers and judges.

---

## Preview

**Ambulance Dispatch View (Delhi — Yamuna Flood & Ring Road Collapse)**

<img src="docs/demo-dispatch.png" alt="Q-Route Dispatch View" width="100%" />

**Quantum Lab View (Classical Exact vs. 16-Qubit Qiskit Aer QAOA)**

<img src="docs/demo-quantum-lab.png" alt="Q-Route Quantum Lab" width="100%" />

---

## Architecture

```mermaid
flowchart LR
    UI["React + Leaflet UI<br/>(Dispatch / Quantum Lab)"]
    API["FastAPI Backend"]
    ROUTING["OSRM Matrix & Geometry<br/>(4s Fallback + 10k km Penalty)"]
    CL["Classical Exact<br/>(Permutations)"]
    QU["Quantum QAOA<br/>(Qiskit Aer + COBYLA)"]

    UI -->|"Request"| API
    API --> ROUTING
    ROUTING --> CL
    ROUTING --> QU
    CL --> API
    QU --> API
    API -->|"Routes & Telemetry"| UI
```

- **Live Road Routing:** Uses OSRM (`table/v1/driving` + `route/v1/driving`) with in-memory caching and an automatic `4s`-timeout Haversine fallback. Blocked corridors receive a `10,000 km` penalty.
- **Quantum Pipeline:** Encodes the $N$-stop TSP as a QUBO/Ising Hamiltonian on $N^2$ qubits, optimizes $(\gamma, \beta)$ with SciPy `COBYLA` (`256` optimization shots, `1024` final shots) on `AerSimulator`, and repairs sampled bitstrings into valid loops.

---

## Verified Benchmark

**Preset:** Delhi — *Yamuna Flood & Ring Road Collapse* (AIIMS Trauma Center + 4 stops, blocked edge `S1 <-> S2`, Live OSRM).

| Solver | Road Distance | Runtime* | Qubits | Circuit Depth | Optimality Match |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Classical Exact** | 55.38 km | 2310.97 ms | 0 | — | 100.0% |
| **Quantum QAOA (Qiskit Aer)** | 66.89 km | 4136.89 ms | 16 | 24 | **82.8%** |

*\*Runtime includes live OSRM road-matrix and GeoJSON geometry fetches alongside solver execution.*

---

## Tech Stack

- **Quantum & Math:** Python 3.10+, Qiskit, Qiskit Aer, NumPy, SciPy (`COBYLA`)
- **Backend:** FastAPI, Pydantic, Uvicorn
- **Frontend & Maps:** React, Vite, Tailwind CSS, Leaflet, Lucide Icons, OpenStreetMap, OSRM

---

## Run Locally

### Windows (1-Click)
```bat
start.bat
```
### macOS / Linux (1-Command)
```bash
bash start.sh
```

### Manual Setup

**1. Backend (`:8000`)**
```bash
python -m venv .venv
# Windows: .\.venv\Scripts\Activate.ps1  |  macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn main:app --app-dir backend --reload --port 8000
```

**2. Frontend (`:5173`)**
```bash
cd frontend
npm install   # or: pnpm install
npm run dev   # or: pnpm run dev
```

Open `http://localhost:5173`.

---

## Team

| Member | Role |
| :--- | :--- |
| **Jitesh Hati** | Lead Developer & Quantum Architecture — QUBO/QAOA solver, FastAPI backend, OSRM routing, React/Leaflet Dispatch UI |
| **Supriya Karmakar** | Research & Benchmarking — Disaster corridor presets, Classical vs. QAOA testing, technical documentation |
| **Swati Suman** | Product UX & Presentation — Dispatch View usability review, Round 1 pitch deck & demo narration |

---

## UNIVION Mandatory Disclosures

- **Open-Source Libraries:** `qiskit` & `qiskit-aer` (Apache-2.0); `numpy`, `scipy`, `uvicorn` (BSD-3-Clause); `fastapi`, `pydantic`, `react`, `react-dom`, `vite`, `tailwindcss` (MIT); `leaflet` (BSD-2-Clause); `lucide-react` (ISC).
- **Map Data & Routing APIs:** Map tiles by **OpenStreetMap** contributors (ODbL). Road-network distances and polylines via **OSRM** (`router.project-osrm.org`, BSD-2-Clause) with automatic Haversine fallback.
- **AI Coding Assistants:** Used for boilerplate scaffolding and debugging support; all quantum formulations, routing logic, and benchmark runs were verified by the team.
