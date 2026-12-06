"""FastAPI Command-Center Backend for KaniNilam (KKH-25, DRDA Kanniyakumari)."""

from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime
from typing import Dict, List, Optional

import numpy as np
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.database import (
    fetch_panchayats,
    fetch_raw_assets,
    fetch_recent_inspections,
    fetch_single_raw_asset,
    get_connection,
    init_and_seed_db,
)
from app.ml_engine import ml_engine
from app.schemas import (
    AnalyticsSummaryResponse,
    AssetResponse,
    FlagSanctionRequest,
    InspectionCreateRequest,
    PanchayatInfo,
    SimulationRequest,
    SimulationResponse,
    WardBoundary,
)
from app.seed_data import WARD_DEFINITIONS


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_and_seed_db(force_reset=False)
    ml_engine.train_on_startup()
    yield


app = FastAPI(
    title="KaniNilam API — Panchayat Infrastructure Digital Twin (KKH-25)",
    description="AI-powered Geospatial Digital Twin & Decision-Support Engine for DRDA Kanniyakumari, Govt. of Tamil Nadu.",
    version="2.5.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> Dict[str, object]:
    return {
        "status": "operational",
        "platform": "KaniNilam (KKH-25)",
        "authority": "DRDA Kanniyakumari, Govt. of Tamil Nadu",
        "ml_engine": ml_engine.get_metadata(),
    }


@app.get("/api/panchayats", response_model=List[PanchayatInfo])
def list_panchayats() -> List[Dict[str, object]]:
    return fetch_panchayats()


@app.get("/api/assets", response_model=List[AssetResponse])
def list_assets(
    panchayat_id: str = Query(default="thovalai", description="thovalai | suchindram | mylaudy | all"),
    category: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    condition: Optional[str] = Query(default=None),
) -> List[Dict[str, object]]:
    # Score across all pilot assets together so IsolationForest batch context stays stable, then filter
    all_raw = fetch_raw_assets(None)
    all_scored = ml_engine.enrich_assets(all_raw)

    filtered = all_scored
    if panchayat_id and panchayat_id != "all":
        filtered = [a for a in filtered if a["panchayat_id"] == panchayat_id]
    if category and category != "All":
        filtered = [a for a in filtered if a["category"] == category]
    if ward and ward != "All":
        filtered = [a for a in filtered if a["ward"] == ward]
    if condition and condition != "All":
        filtered = [a for a in filtered if a["condition"] == condition]

    return filtered


@app.get("/api/assets/{asset_id}", response_model=AssetResponse)
def get_asset_detail(asset_id: str) -> Dict[str, object]:
    all_raw = fetch_raw_assets(None)
    all_scored = ml_engine.enrich_assets(all_raw)
    for a in all_scored:
        if a["asset_id"] == asset_id:
            return a
    raise HTTPException(status_code=404, detail=f"Asset {asset_id} not found")


@app.post("/api/assets/{asset_id}/inspect", response_model=AssetResponse)
def submit_field_inspection(asset_id: str, payload: InspectionCreateRequest) -> Dict[str, object]:
    """Field-to-Twin live sync: persists inspection to SQLite, updates asset state, and re-scores ML vulnerability."""
    existing_raw = fetch_single_raw_asset(asset_id)
    if not existing_raw:
        raise HTTPException(status_code=404, detail=f"Asset {asset_id} not found")

    all_before = ml_engine.enrich_assets(fetch_raw_assets(None))
    before_item = next(a for a in all_before if a["asset_id"] == asset_id)
    prev_score = float(before_item["vulnerability_score"])

    now_dt = datetime.now()
    now_str = now_dt.strftime("%Y-%m-%d %H:%M:%S")
    today_date = now_dt.strftime("%Y-%m-%d")

    new_cond = payload.observed_condition
    if new_cond == "Good":
        # Maintenance/rehabilitation verified on ground
        new_months_maint = 0
        new_last_maint = today_date
        new_defects = max(0, int(existing_raw["historical_defects"]) - 2)
        new_flagged = 0
        new_sanction_status = "Monitoring"
        default_cost = max(0.8, round(float(existing_raw["sanctioned_estimate_lakh"]) * 0.35, 1))
    elif new_cond == "Needs Repair":
        new_months_maint = max(18, int(existing_raw["months_since_maintenance"]))
        new_last_maint = existing_raw["last_maintenance_date"]
        new_defects = max(2, int(existing_raw["historical_defects"]))
        new_flagged = int(existing_raw["flagged_for_sanction"])
        new_sanction_status = existing_raw["sanction_status"]
        default_cost = float(existing_raw["estimated_repair_lakh"])
    else:  # Critical
        new_months_maint = max(32, int(existing_raw["months_since_maintenance"]))
        new_last_maint = existing_raw["last_maintenance_date"]
        new_defects = min(6, max(4, int(existing_raw["historical_defects"]) + 1))
        new_flagged = 1
        new_sanction_status = (
            existing_raw["sanction_status"]
            if existing_raw["sanction_status"] == "DRDA Sanction Approved"
            else "Flagged for GPDP"
        )
        default_cost = round(max(float(existing_raw["estimated_repair_lakh"]), float(existing_raw["sanctioned_estimate_lakh"]) * 1.15), 1)

    updated_cost = (
        round(float(payload.estimated_repair_lakh), 1)
        if payload.estimated_repair_lakh is not None
        else default_cost
    )

    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            """
            UPDATE assets
            SET condition = ?,
                months_since_maintenance = ?,
                last_maintenance_date = ?,
                estimated_repair_lakh = ?,
                historical_defects = ?,
                flagged_for_sanction = ?,
                sanction_status = ?
            WHERE asset_id = ?
            """,
            (
                new_cond,
                new_months_maint,
                new_last_maint,
                updated_cost,
                new_defects,
                new_flagged,
                new_sanction_status,
                asset_id,
            ),
        )
        conn.commit()
    finally:
        conn.close()

    # Re-run ML Vulnerability Engine immediately on updated state
    all_after = ml_engine.enrich_assets(fetch_raw_assets(None))
    after_item = next(a for a in all_after if a["asset_id"] == asset_id)
    new_score = float(after_item["vulnerability_score"])

    note_text = payload.notes.strip() or (
        f"Field sync update: condition verified as '{new_cond}' (Repair est. ₹{updated_cost:.1f}L)."
    )

    conn = get_connection()
    try:
        conn.execute(
            """
            INSERT INTO inspections (
                asset_id, inspected_at, inspector_role, inspector_name,
                observed_condition, notes, photo_data_url, gps_verified,
                previous_score, updated_score
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                asset_id,
                now_str,
                payload.inspector_role,
                payload.inspector_name,
                new_cond,
                note_text,
                payload.photo_data_url,
                1,
                prev_score,
                new_score,
            ),
        )
        conn.commit()
    finally:
        conn.close()

    refreshed_all = ml_engine.enrich_assets(fetch_raw_assets(None))
    return next(a for a in refreshed_all if a["asset_id"] == asset_id)


@app.post("/api/assets/{asset_id}/flag", response_model=AssetResponse)
def flag_asset_for_sanction(asset_id: str, payload: FlagSanctionRequest) -> Dict[str, object]:
    existing = fetch_single_raw_asset(asset_id)
    if not existing:
        raise HTTPException(status_code=404, detail=f"Asset {asset_id} not found")

    if payload.sanction_status:
        new_status = payload.sanction_status
    else:
        if payload.flagged:
            new_status = (
                "DRDA Sanction Approved"
                if payload.actor_role == "DRDA Project Director"
                else "Flagged for GPDP"
            )
        else:
            new_status = "Monitoring"

    conn = get_connection()
    try:
        conn.execute(
            """
            UPDATE assets
            SET flagged_for_sanction = ?, sanction_status = ?
            WHERE asset_id = ?
            """,
            (1 if payload.flagged else 0, new_status, asset_id),
        )
        if payload.note:
            now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            all_curr = ml_engine.enrich_assets(fetch_raw_assets(None))
            curr_item = next(a for a in all_curr if a["asset_id"] == asset_id)
            sc = float(curr_item["vulnerability_score"])
            conn.execute(
                """
                INSERT INTO inspections (
                    asset_id, inspected_at, inspector_role, inspector_name,
                    observed_condition, notes, gps_verified, previous_score, updated_score
                ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                """,
                (
                    asset_id,
                    now_str,
                    payload.actor_role,
                    f"{payload.actor_role} Desk",
                    existing["condition"],
                    payload.note,
                    sc,
                    sc,
                ),
            )
        conn.commit()
    finally:
        conn.close()

    refreshed_all = ml_engine.enrich_assets(fetch_raw_assets(None))
    return next(a for a in refreshed_all if a["asset_id"] == asset_id)


@app.get("/api/analytics/summary", response_model=AnalyticsSummaryResponse)
def get_analytics_summary(
    panchayat_id: str = Query(default="thovalai", description="thovalai | suchindram | mylaudy | all"),
) -> Dict[str, object]:
    panchayats = fetch_panchayats()
    p_map = {p["panchayat_id"]: p for p in panchayats}

    all_scored = ml_engine.enrich_assets(fetch_raw_assets(None))
    if panchayat_id != "all" and panchayat_id not in p_map:
        raise HTTPException(status_code=404, detail=f"Panchayat '{panchayat_id}' not found")

    scoped = all_scored if panchayat_id == "all" else [a for a in all_scored if a["panchayat_id"] == panchayat_id]
    p_info = (
        {
            "name": "All Pilot Panchayats (District Command Rollup)",
            "block_name": "Thovalai & Agastheeswaram Blocks",
        }
        if panchayat_id == "all"
        else p_map[panchayat_id]
    )

    mapped_assets = len(scoped)
    critical_alerts = sum(1 for a in scoped if a["condition"] == "Critical")
    needs_repair_count = sum(1 for a in scoped if a["condition"] == "Needs Repair")
    good_count = sum(1 for a in scoped if a["condition"] == "Good")

    avg_vuln = round(float(np.mean([a["vulnerability_score"] for a in scoped])), 1) if scoped else 0.0
    health_index = round(max(0.0, 100.0 - avg_vuln), 1)
    backlog_lakh = round(
        sum(float(a["estimated_repair_lakh"]) for a in scoped if a["condition"] != "Good" or a["flagged_for_sanction"]),
        1,
    )
    flagged_count = sum(1 for a in scoped if a["flagged_for_sanction"])
    anomalies_list = [
        {
            "asset_id": a["asset_id"],
            "name": a["name"],
            "panchayat_id": a["panchayat_id"],
            "panchayat_name": a["panchayat_name"],
            "ward": a["ward"],
            "category": a["category"],
            "scheme": a["scheme"],
            "vulnerability_score": a["vulnerability_score"],
            "estimated_repair_lakh": a["estimated_repair_lakh"],
            "sanctioned_estimate_lakh": a["sanctioned_estimate_lakh"],
            "months_since_maintenance": a["months_since_maintenance"],
            "anomaly_type": a["anomaly_type"],
            "anomaly_reason": a["anomaly_reason"],
            "anomaly_severity": a["anomaly_severity"],
        }
        for a in scoped
        if a["is_anomaly"]
    ]

    # Category breakdown
    categories_order = ["Roads", "OHT/Water", "Anganwadis", "Drainage", "Public Buildings", "Streetlights"]
    category_breakdown = []
    for cat in categories_order:
        c_items = [a for a in scoped if a["category"] == cat]
        if not c_items:
            continue
        category_breakdown.append(
            {
                "category": cat,
                "count": len(c_items),
                "critical": sum(1 for a in c_items if a["condition"] == "Critical"),
                "avg_vulnerability": round(float(np.mean([a["vulnerability_score"] for a in c_items])), 1),
                "backlog_lakh": round(
                    sum(float(a["estimated_repair_lakh"]) for a in c_items if a["condition"] != "Good"),
                    1,
                ),
            }
        )

    # Scheme breakdown
    schemes_seen = sorted({a["scheme"] for a in scoped})
    scheme_breakdown = []
    for sch in schemes_seen:
        s_items = [a for a in scoped if a["scheme"] == sch]
        scheme_breakdown.append(
            {
                "scheme": sch,
                "assets_count": len(s_items),
                "backlog_lakh": round(
                    sum(float(a["estimated_repair_lakh"]) for a in s_items if a["condition"] != "Good"),
                    1,
                ),
                "avg_vulnerability": round(float(np.mean([a["vulnerability_score"] for a in s_items])), 1),
            }
        )
    scheme_breakdown.sort(key=lambda x: x["backlog_lakh"], reverse=True)

    # Ward polygons & vulnerability heatmap data
    target_pid = "thovalai" if panchayat_id == "all" else panchayat_id
    ward_defs = WARD_DEFINITIONS.get(target_pid, [])
    ward_assets_source = [a for a in all_scored if a["panchayat_id"] == target_pid]
    ward_summaries: List[WardBoundary] = []
    for wd in ward_defs:
        w_items = [a for a in ward_assets_source if a["ward"] == wd["ward"]]
        w_avg = round(float(np.mean([a["vulnerability_score"] for a in w_items])), 1) if w_items else 25.0
        w_crit = sum(1 for a in w_items if a["condition"] == "Critical")
        w_backlog = round(
            sum(float(a["estimated_repair_lakh"]) for a in w_items if a["condition"] != "Good"),
            1,
        )
        ward_summaries.append(
            WardBoundary(
                ward=wd["ward"],
                ward_number=wd["ward_number"],
                habitation_name=wd["habitation_name"],
                population=wd["population"],
                polygon=wd["polygon"],
                center=wd["center"],
                avg_vulnerability=w_avg,
                critical_assets=w_crit,
                total_assets=len(w_items),
                backlog_lakh=w_backlog,
            )
        )

    # Panchayat comparison across all 3 pilot panchayats (for DRDA PD & BDO views)
    panchayat_comparison = []
    for p in panchayats:
        pid = p["panchayat_id"]
        p_items = [a for a in all_scored if a["panchayat_id"] == pid]
        p_avg_v = round(float(np.mean([a["vulnerability_score"] for a in p_items])), 1) if p_items else 0.0
        panchayat_comparison.append(
            {
                "panchayat_id": pid,
                "name": p["name"],
                "block_name": p["block_name"],
                "population": p["population"],
                "annual_grant_lakh": p["annual_grant_lakh"],
                "assets_count": len(p_items),
                "critical_count": sum(1 for a in p_items if a["condition"] == "Critical"),
                "avg_vulnerability": p_avg_v,
                "health_index": round(100.0 - p_avg_v, 1),
                "backlog_lakh": round(
                    sum(float(a["estimated_repair_lakh"]) for a in p_items if a["condition"] != "Good"),
                    1,
                ),
            }
        )

    total_pop = (
        sum(p["population"] for p in panchayats)
        if panchayat_id == "all"
        else int(p_map[panchayat_id]["population"])
    )

    return {
        "panchayat_id": panchayat_id,
        "panchayat_name": p_info["name"],
        "block_name": p_info["block_name"],
        "mapped_assets": mapped_assets,
        "critical_alerts": critical_alerts,
        "needs_repair_count": needs_repair_count,
        "good_count": good_count,
        "village_health_index": health_index,
        "avg_vulnerability_score": avg_vuln,
        "total_backlog_lakh": backlog_lakh,
        "flagged_for_sanction_count": flagged_count,
        "anomalies_detected_count": len(anomalies_list),
        "total_population_covered": total_pop,
        "model_metadata": ml_engine.get_metadata(),
        "category_breakdown": category_breakdown,
        "scheme_breakdown": scheme_breakdown,
        "ward_summaries": ward_summaries,
        "panchayat_comparison": panchayat_comparison,
        "anomalies": anomalies_list,
        "recent_inspections": fetch_recent_inspections(panchayat_id, limit=8),
    }


@app.post("/api/simulate", response_model=SimulationResponse)
def run_budget_simulation(payload: SimulationRequest) -> Dict[str, object]:
    panchayats = {p["panchayat_id"]: p for p in fetch_panchayats()}
    all_scored = ml_engine.enrich_assets(fetch_raw_assets(None))

    if payload.panchayat_id != "all" and payload.panchayat_id not in panchayats:
        raise HTTPException(status_code=404, detail=f"Panchayat '{payload.panchayat_id}' not found")

    scoped = (
        all_scored
        if payload.panchayat_id == "all"
        else [a for a in all_scored if a["panchayat_id"] == payload.panchayat_id]
    )
    p_name = (
        "All Pilot Panchayats (District Rollup)"
        if payload.panchayat_id == "all"
        else panchayats[payload.panchayat_id]["name"]
    )

    sim_result = ml_engine.simulate_budget_allocation(
        enriched_assets=scoped,
        budget_lakh=payload.budget_lakh,
        sector=payload.sector,
        optimization_mode=payload.optimization_mode,
    )

    return {
        "panchayat_id": payload.panchayat_id,
        "panchayat_name": p_name,
        "sector": payload.sector,
        "optimization_mode": payload.optimization_mode,
        "budget_lakh": payload.budget_lakh,
        **sim_result,
    }


@app.post("/api/demo/reset")
def reset_demo_state() -> Dict[str, object]:
    init_and_seed_db(force_reset=True)
    return {"status": "reset_complete", "message": "Pilot Panchayats restored to baseline hackathon dataset."}
