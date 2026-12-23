<div align="center">

# ⚡ Q-Route

### Hybrid Quantum-Classical Emergency Rescue Router

**Real-time disaster-response dispatch optimization combining live OpenStreetMap/OSRM road-network routing with Qiskit Aer QAOA and a dual-mode Dispatch + Quantum Lab UI.**

[![Track: Quantum Computing](https://img.shields.io/badge/Track-Quantum%20Computing-7C3AED?style=for-the-badge)](https://shields.io/)
[![Event: UNIVION Chronos De Novo](https://img.shields.io/badge/Event-UNIVION%20Chronos%20De%20Novo-0EA5E9?style=for-the-badge)](https://shields.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](https://opensource.org/licenses/MIT)

[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Qiskit](https://img.shields.io/badge/Qiskit-Aer-6929C4?style=flat-square&logo=qiskit&logoColor=white)](https://www.ibm.com/quantum/qiskit)
[![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Leaflet](https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![OSRM](https://img.shields.io/badge/OSRM-Road%20Routing-2563EB?style=flat-square&logo=openstreetmap&logoColor=white)](https://project-osrm.org/)

</div>

---

## 🖥️ Live Preview

<div align="center">
  <img src="docs/demo-dispatch.png" alt="Q-Route Ambulance Dispatch View — Delhi Yamuna Flood & Ring Road Collapse (Live OSRM)" width="100%" />
  <br />
  <sub><i><b>Ambulance Dispatch View (Jargon-free):</b> Live OSRM road network, 66.89 km route, ETA ~134 min, 1 roadblock bypassed, and turn-by-turn stop sequence.</i></sub>
</div>

<br />

<div align="center">
  <img src="docs/demo-quantum-lab.png" alt="Q-Route Quantum Lab View — Delhi Yamuna Flood & Ring Road Collapse (Live OSRM)" width="100%" />
  <br />
  <sub><i><b>Quantum Lab View (Judge Benchmark):</b> Side-by-side Classical Exact vs. 16-qubit Qiskit Aer QAOA telemetry (82.8% optimality match, circuit depth 24).</i></sub>
</div>

---

## 🚀 Overview

> **Track:** Quantum Computing | **Event:** UNIVION: CHRONOS DE NOVO by SIEEDS Foundation

**Q-Route** is a hybrid quantum-classical disaster-response routing platform that computes optimal emergency dispatch loops across flood- or blockade-affected urban corridors. It runs a real **Qiskit Aer QAOA** quantum solver side-by-side against a **classical exact baseline** over live **OpenStreetMap/OSRM road-network geometry**, presenting operators with a jargon-free **Dispatch View** while letting judges inspect circuit telemetry in **Quantum Lab**.

---

## ✨ Key Features

- **Interactive Disaster Presets (OpenStreetMap + Leaflet):** Preconfigured emergency scenarios for **Delhi** (*Yamuna Flood & Ring Road Collapse*), **Kolkata** (*Cyclone Waterlogging & Bridge Closure*), and **Haldia** (*Industrial Port Surge & NH-116 Blockade*).
- **Live OSRM Road-Network Routing:** Queries OSRM `table/v1/driving` for real driving distance matrices and `route/v1/driving` for curving GeoJSON road polylines, cached in memory with an automatic `4s`-timeout Haversine fallback when the routing API is unreachable.
- **Dual-Mode UX (`Dispatch View` vs. `Quantum Lab`):** Operators get a jargon-free **Dispatch View** showing the turn-by-turn stop sequence, total road distance, ETA, and bypassed roadblocks, while judges can toggle to **Quantum Lab** for side-by-side QAOA vs. Classical telemetry.
- **Dynamic Blocked-Road Toggling:** Click or toggle road edges between the hospital depot and target stops; blocked corridors receive a `10,000 km` penalty in the routing distance matrix so both solvers dynamically reroute around disrupted infrastructure.
- **Real Quantum QAOA Solver (`Qiskit Aer`):** Encodes the $N$-stop Vehicle Routing / Traveling Salesperson Problem as a QUBO/Ising Hamiltonian on $N^2$ qubits (up to 4 stops = 16 qubits), optimizes variational $\gamma, \beta$ parameters via `COBYLA` (`256` optimization shots, `1024` final measurement shots) on `AerSimulator`, and decodes/repairs sampled bitstrings into valid rescue tours.
- **Classical Exact Baseline:** Evaluates all stop permutations (`itertools.permutations`) over the same penalized routing distance matrix to provide an exact ground-truth optimality benchmark.

---

## 🧠 How It Works

1. **Live OSRM Road-Network Routing & Blocked-Road Penalty:** Fetches pairwise driving distances via OSRM `table/v1/driving` and curving road polylines via `route/v1/driving` (cached in memory with automatic `4s`-timeout Haversine fallback), then injects a `10,000 km` penalty onto any road segment toggled as blocked.
2. **Classical Exact Baseline:** Exhaustively evaluates every stop permutation (`itertools.permutations`) over the penalized distance matrix to establish the exact ground-truth optimal rescue loop and distance.
3. **QUBO-to-Ising Mapping ($N^2$ Qubits):** Formulates the $N$-stop routing problem as a Quadratic Unconstrained Binary Optimization (QUBO) problem with tour-validity constraints and maps it to an Ising Hamiltonian across $N^2$ qubits (up to 4 stops = 16 qubits).
4. **Qiskit Aer QAOA + COBYLA Optimization:** Executes a parameterized QAOA ansatz on `AerSimulator` using `COBYLA` (`256` optimization shots, `1024` final measurement shots), then decodes and repairs sampled bitstrings into valid dispatch routes alongside full quantum telemetry.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    UI["React + Vite + Tailwind Dual-Mode UI<br/>(Dispatch View / Quantum Lab + Leaflet Map)"]
    API["FastAPI Backend<br/>(GET /presets, POST /solve/*)"]
    DIST["OSRM Road-Network Matrix + Geometry<br/>(Auto Haversine Fallback + 10,000 km Block Penalty)"]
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

## 📊 Verified Benchmark

Measured on the **Delhi — Yamuna Flood & Ring Road Collapse** live OSRM benchmark (AIIMS Trauma Center depot + 4 stops, blocked edge `S1 <-> S2`).

| Solver | Route Distance | Runtime | Qubits Used | Circuit Depth | Optimality Match |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Classical Exact Baseline** | **55.38 km** | **2310.97 ms** (includes live OSRM road-matrix & geometry fetch) | 0 (Exact) | — | 100.0% (Ground Truth) |
| **Quantum QAOA (Qiskit Aer)** | **66.89 km** | **4136.89 ms** (includes live OSRM + 16-qubit QAOA/COBYLA) | 16 | 24 | **82.8%** |

> *Note: Reported runtimes include live OSRM API road-matrix and geometry fetching alongside solver execution.*

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Quantum & Optimization** | ![Qiskit](https://img.shields.io/badge/Qiskit%20%26%20Aer-6929C4?style=flat-square&logo=qiskit&logoColor=white) ![NumPy](https://img.shields.io/badge/NumPy-013243?style=flat-square&logo=numpy&logoColor=white) ![SciPy](https://img.shields.io/badge/SciPy%20COBYLA-8CAAE6?style=flat-square&logo=scipy&logoColor=white) |
| **Backend API** | ![Python](https://img.shields.io/badge/Python%203.10%2B-3776AB?style=flat-square&logo=python&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white) ![Pydantic](https://img.shields.io/badge/Pydantic-E92063?style=flat-square&logo=pydantic&logoColor=white) ![Uvicorn](https://img.shields.io/badge/Uvicorn-499848?style=flat-square&logo=gunicorn&logoColor=white) |
| **Frontend & Mapping** | ![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) ![Leaflet](https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white) ![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap-7EBC6F?style=flat-square&logo=openstreetmap&logoColor=white) ![OSRM](https://img.shields.io/badge/OSRM-Road%20Routing-2563EB?style=flat-square&logo=openstreetmap&logoColor=white) |

---

## ⚙️ Local Setup & Run

### Prerequisites
- **Python 3.10–3.12**
- **Node.js 18+** (works with `npm` or `pnpm`)

### Quick Start (1-Command Launch)

Launch both the FastAPI backend (`:8000`) and Vite frontend (`:5173`) together from the project root:

| OS | Command |
| :--- | :--- |
| **macOS / Linux** | `bash start.sh` (or `./start.sh`) |
| **Windows** | `start.bat` (or double-click it) |

### Manual Setup

#### 1. Backend (FastAPI + Qiskit Aer)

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

#### 2. Frontend (React + Vite + Leaflet)

Dependencies defined in `frontend/package.json`: `react`, `react-dom`, `leaflet`, `lucide-react` (dev: `vite`, `@vitejs/plugin-react`, `tailwindcss`, `postcss`, `autoprefixer`, `@types/react`, `@types/react-dom`).

```bash
cd frontend
npm install   # or: pnpm install
npm run dev   # or: pnpm run dev
```

Open `http://localhost:5173` in your browser.

---

## 📜 Mandatory Disclosures

### UNIVION Mandatory Third-Party & Open-Source Disclosures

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
- **Map Data, Tiles & Routing:**
  - **OpenStreetMap** contributors — Map data and tiles licensed under the **Open Database License (ODbL)**.
  - **OSRM** (`router.project-osrm.org`, BSD-2-Clause) — OpenStreetMap road-network routing API for driving distance matrices and route geometry, with automatic straight-line Haversine fallback when unavailable.
- **AI Coding Assistants:**
  - AI coding assistants were used during development for code scaffolding, boilerplate generation, and debugging support; all quantum formulations, integration logic, and benchmark runs were reviewed and verified by the team.

---

## 👥 Team

- **Jitesh Hati**
- **Supriya Karmakar**
- **Swati Suman**
