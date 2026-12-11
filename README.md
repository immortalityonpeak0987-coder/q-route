# Q-Route — Hybrid Quantum-Classical Emergency Rescue Router

> **Track:** Quantum Computing | **Event:** UNIVION: CHRONOS DE NOVO by SIEEDS Foundation

**Q-Route** is a hybrid quantum-classical disaster-response routing platform that computes optimal emergency dispatch loops across flood- or blockade-affected urban corridors. It runs a real **Qiskit Aer QAOA** quantum solver side-by-side against a **classical exact baseline** on interactive OpenStreetMap scenarios, allowing emergency planners to toggle blocked road segments in real time and inspect route distance, latency, and quantum circuit telemetry.

---

## Key Features

- **Interactive Disaster Presets (OpenStreetMap + Leaflet):** Preconfigured emergency scenarios for **Delhi** (*Yamuna Flood & Ring Road Collapse*), **Kolkata** (*Cyclone Waterlogging & Bridge Closure*), and **Haldia** (*Industrial Port Surge & NH-116 Blockade*).
- **Dynamic Blocked-Road Toggling:** Click or toggle road edges between the hospital depot and target stops; blocked corridors receive a `10,000 km` penalty in the Haversine distance matrix so both solvers dynamically reroute around disrupted infrastructure.
- **Real Quantum QAOA Solver (`Qiskit Aer`):** Encodes the $N$-stop Vehicle Routing / Traveling Salesperson Problem as a QUBO/Ising Hamiltonian on $N^2$ qubits (up to 4 stops = 16 qubits), optimizes variational $\gamma, \beta$ parameters via `COBYLA` (`256` optimization shots, `1024` final measurement shots) on `AerSimulator`, and decodes/repairs sampled bitstrings into valid rescue tours.
- **Classical Exact Baseline:** Evaluates all stop permutations (`itertools.permutations`) over the same Haversine + penalty matrix to provide an exact ground-truth optimality benchmark.

---

## System Architecture

```mermaid
flowchart LR
    UI["React + Vite + Tailwind UI<br/>(Leaflet + OpenStreetMap Tiles)"]
    API["FastAPI Backend<br/>(GET /presets, POST /solve/*)"]
    DIST["Haversine Distance Matrix<br/>+ Blocked-Edge Penalty (10,000 km)"]
    CL["Classical Exact Solver<br/>(Exhaustive Permutations)"]
    QU["Quantum QAOA Solver<br/>(N^2 QUBO -> Ising -> Qiskit AerSimulator + COBYLA)"]

    UI -->|"JSON Request (depot, stops, blocked_edges)"| API
    API --> DIST
    DIST --> CL
    DIST --> QU
    CL -->|"route_order, total_distance_km, runtime_ms"| API
    QU -->|"route_order, distance, runtime, qubits, depth, shots"| API
    API -->|"Side-by-Side Comparison & Telemetry"| UI
```

---

## Verified Benchmark Snapshot (Haldia Preset)

Measured on the **Haldia — Industrial Port Surge & NH-116 Blockade** preset (Haldia SD Hospital depot + 4 stops, blocked edge `depot <-> S1`):

| Solver | Route Distance | Runtime | Qubits Used | Circuit Depth | Optimality Match |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Classical Exact Baseline** | **20.20 km** | **0.45 ms** | 0 | — | 100.0% (Ground Truth) |
| **Quantum QAOA (Qiskit Aer)** | **24.19 km** | **1154.70 ms** | 16 ($4^2$) | 24 | **83.5%** |

---

## Local Setup & Run

### Prerequisites
- **Python 3.10+**
- **Node.js 18+** & **npm**

### 1. Backend (FastAPI + Qiskit Aer)

Dependencies defined in `backend/requirements.txt`: `fastapi`, `uvicorn`, `pydantic`, `numpy`, `qiskit`, `qiskit-aer`, `scipy`.

```bash
python -m venv .venv
# Windows (PowerShell): .\.venv\Scripts\Activate.ps1
# macOS / Linux:        source .venv/bin/activate

pip install -r backend/requirements.txt
```

Start the API server on port `8000` using either option:

```bash
# Option A: from the project root
uvicorn main:app --app-dir backend --reload --port 8000

# Option B: from inside backend/
cd backend
uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite + Leaflet)

Dependencies defined in `frontend/package.json`: `react`, `react-dom`, `leaflet`, `lucide-react` (dev: `@vitejs/plugin-react`, `tailwindcss`, `postcss`, `autoprefixer`, `@types/react`, `@types/react-dom`).

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser (configured in `backend/main.py` CORS `allow_origins`).

---

## Mandatory Third-Party & Open-Source Disclosures

- **Quantum & Scientific Computing (Python):**
  - `qiskit` & `qiskit-aer` (Apache-2.0) — Quantum circuit construction, transpilation, and `AerSimulator` execution.
  - `numpy` & `scipy` (BSD-3-Clause) — Matrix computations and `COBYLA` classical variational parameter optimization.
- **Backend Web Stack (Python):**
  - `fastapi` & `pydantic` (MIT) — REST API routing and request/response schema validation.
  - `uvicorn` (BSD-3-Clause) — ASGI server.
- **Frontend & Mapping Stack (JavaScript/TypeScript):**
  - `react` & `react-dom` (MIT) — Component UI framework.
  - `leaflet` (BSD-2-Clause) — Interactive web map rendering.
  - `lucide-react` (ISC) — UI iconography.
  - `tailwindcss`, `postcss`, `autoprefixer`, `vite`, `@vitejs/plugin-react` (MIT) — Styling and build toolchain.
- **Map Data & Tiles:**
  - **OpenStreetMap** contributors — Map data and tiles licensed under the **Open Database License (ODbL)**.
- **AI Coding Assistants:**
  - AI coding assistants were used during development for code scaffolding, boilerplate generation, and debugging support; all quantum formulations, integration logic, and benchmark runs were reviewed and verified by the team.

---

## Team

- **Jitesh Hati**
- `[Teammate Names]`
