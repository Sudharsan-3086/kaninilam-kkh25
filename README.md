# KaniNilam (கனிநிலம்) — Panchayat Infrastructure Digital Twin & AI Decision-Support Platform

> **Kanniyakumari Hackathon — Problem Statement KKH-25**  
> **Authority**: District Rural Development Agency (DRDA), Kanniyakumari • Rural Development & Panchayat Raj Dept., Govt. of Tamil Nadu

**KaniNilam** is a live, state-grade geospatial digital twin and AI decision-support command center built to empower **DRDA Project Directors**, **Block Development Officers (BDOs)**, and **Village Panchayat Secretaries** across Kanniyakumari District.

---

## Pilot Geography & Governance Authenticity

- **Thovalai Village Panchayat** (`8.2290° N, 77.5060° E` — Thovalai Block): Wards 1–6 covering Flower Market BT Road, Thovalai North OHT (60 KL), Thirumalai Murugan Foothill Temple Tank, Pazhayar Feeder Stormwater Channel, Madhavalayam & Aralvoimozhi Link Roads, ICDS Anganwadis, Panchayat Union Primary School, and Solar Streetlight Clusters.
- **Suchindram Panchayat** (`8.1558° N, 77.4654° E` — Agastheeswaram Block): Thanumalayan Teppakulam Drain, Sannathi/Car Street CC Road, Pazhayar River Bank OHT, Karkadu & Nalloor Links, Akkarai PU Middle School, Asramam Flood Channel, and MCC Yard.
- **Mylaudy Panchayat** (`8.1485° N, 77.5015° E` — Agastheeswaram Block): Stone Sculptors Cooperative Heavy-Load Road, Mylaudy Central OHT, Puthanery Pond Bund, Kulasekarapuram & Vazhukkamparai Links, and Primary Health Sub-Centre.
- **Tamil Nadu Schemes Mapped**: *TNRRIS*, *Jal Jeevan Mission (JJM)*, *Swachh Bharat Mission (G)*, *MGNREGS*, and *15th Finance Commission Grant*.

---

## Core Modules

1. **Live Spatial Digital Twin (2D/3D MapLibre Command View)**
   - Instant toggle between **Dark Command-Center**, **Satellite HD (Esri World Imagery)**, and **Street OSM** basemaps.
   - **3D Risk Extrusion Mode** (`52°` isometric pitch with vulnerability-scaled 3D asset columns & glowing road/drainage corridors).
   - **Layer Controls** (Roads, OHT/Water, Anganwadis, Drainage & Temple Tanks, Public Buildings, Streetlights) + **Ward Vulnerability Heatmap** (Wards 1–6 choropleth & radial density heat layer).
   - **Interactive Asset Drawer** with Explainable AI (XAI) risk attribution, inspection audit timeline, and priority sanction flagging.
2. **Real Scikit-Learn AI Vulnerability & Anomaly Engine**
   - `RandomForestRegressor` trained on startup on **500 realistic historical rural asset degradation records** (`R² > 0.94`), dynamically computing 0–100 Vulnerability Scores, Explainable AI breakdowns, and Priority ROI Indices.
   - `IsolationForest` + DRDA audit rules detecting disproportionate maintenance gaps, premature asset distress, and cost-overrun risks.
3. **Interactive "What-If" Budget Simulator**
   - Exact **0/1 Knapsack Dynamic Programming** optimizer over **₹2 Lakhs – ₹50 Lakhs** grant envelopes, sector priority filters, and dual objectives (*Max Risk Reduction* vs. *Max Citizens Impacted*).
   - Real-time Before vs. After Village Risk KPIs, Recharts Ward Bar & Sector Health Radar comparisons, CSV export, and **Printable Official GPDP Action Plan**.
4. **Field-to-Twin Mobile Sync + Role-Based Access Control (RBAC)**
   - Live Role Switcher (`DRDA Project Director`, `Block Development Officer (BDO)`, `Village Panchayat Secretary` with read-only budget enforcement).
   - Mobile-ready geo-tagged inspection form with photo evidence upload & auto-GPS watermark generator — persisting to SQLite, re-running the ML model, and updating map markers & KPIs with zero page reload.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend (`/backend`)** | Python 3.11+, FastAPI, Pydantic v2, SQLite (auto-seeded, zero external DB setup), Scikit-Learn, NumPy, Pandas |
| **Frontend (`/frontend`)** | React 18, Vite, TypeScript, Tailwind CSS, MapLibre GL JS (2D/3D), Recharts, Lucide Icons |

---

## One-Command Startup (Windows PowerShell)

```powershell
cd D:\kaninilam-kkh25
.\start.ps1
```

- **Frontend Command Center**: `http://localhost:5173`
- **FastAPI Interactive Docs**: `http://127.0.0.1:8000/docs`

### Manual Startup / Testing

```powershell
# Run automated Backend API + ML tests
cd D:\kaninilam-kkh25\backend
.\.venv\Scripts\python.exe -m pytest tests/test_api.py -v

# Start Backend manually
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Build / Start Frontend manually
cd D:\kaninilam-kkh25\frontend
npm run build
npm run dev
```
