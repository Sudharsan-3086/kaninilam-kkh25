"""Automated verification suite for KaniNilam FastAPI + Scikit-Learn ML Backend."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Point tests at an isolated temporary SQLite database so production kaninilam.db stays clean
_tmp_db = Path(tempfile.gettempdir()) / "kaninilam_test_kkh25.db"
if _tmp_db.exists():
    _tmp_db.unlink()
os.environ["KANINILAM_DB_PATH"] = str(_tmp_db)

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health_and_ml_metadata(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "operational"
    assert body["ml_engine"]["training_records"] == 500
    assert body["ml_engine"]["validation_r2"] > 0.85


def test_panchayats_authentic_kanniyakumari_pilots(client: TestClient):
    res = client.get("/api/panchayats")
    assert res.status_code == 200
    items = res.json()
    ids = [p["panchayat_id"] for p in items]
    assert ids == ["thovalai", "suchindram", "mylaudy"]
    thovalai = items[0]
    assert abs(thovalai["center_lat"] - 8.2290) < 0.001
    assert abs(thovalai["center_lon"] - 77.5060) < 0.001


def test_assets_scoring_xai_and_anomalies(client: TestClient):
    res = client.get("/api/assets", params={"panchayat_id": "thovalai"})
    assert res.status_code == 200
    assets = res.json()
    assert len(assets) == 18

    top = assets[0]
    assert 0 <= top["vulnerability_score"] <= 100
    assert top["priority_roi_index"] > 0
    bd = top["breakdown"]
    total_bd = (
        bd["age_fatigue"]
        + bd["coastal_rainfall_exposure"]
        + bd["maintenance_delay"]
        + bd["condition_and_load"]
    )
    assert abs(total_bd - top["vulnerability_score"]) <= 1.0
    assert any(a["is_anomaly"] for a in assets)


def test_analytics_summary_and_wards(client: TestClient):
    res = client.get("/api/analytics/summary", params={"panchayat_id": "thovalai"})
    assert res.status_code == 200
    data = res.json()
    assert data["mapped_assets"] == 18
    assert len(data["ward_summaries"]) == 6
    assert len(data["panchayat_comparison"]) == 3


def test_what_if_budget_simulator_modes(client: TestClient):
    res_risk = client.post(
        "/api/simulate",
        json={
            "panchayat_id": "thovalai",
            "budget_lakh": 20.0,
            "sector": "All",
            "optimization_mode": "max_risk_reduction",
        },
    )
    assert res_risk.status_code == 200
    sim_risk = res_risk.json()
    assert sim_risk["allocated_lakh"] <= 20.0
    assert sim_risk["after_village_risk"] < sim_risk["before_village_risk"]
    assert sim_risk["total_citizens_benefited"] > 0
    assert len(sim_risk["sanction_queue"]) >= 2

    res_cit = client.post(
        "/api/simulate",
        json={
            "panchayat_id": "thovalai",
            "budget_lakh": 20.0,
            "sector": "All",
            "optimization_mode": "max_citizens_impacted",
        },
    )
    assert res_cit.status_code == 200
    sim_cit = res_cit.json()
    assert sim_cit["total_citizens_benefited"] >= sim_risk["total_citizens_benefited"]


def test_field_to_twin_inspection_recalculates_ml_score(client: TestClient):
    # Pick a Critical asset in Thovalai (KK-THV-01) and rehabilitate it to 'Good'
    before_res = client.get("/api/assets/KK-THV-01")
    assert before_res.status_code == 200
    before_score = before_res.json()["vulnerability_score"]
    assert before_score > 70.0

    upd_res = client.post(
        "/api/assets/KK-THV-01/inspect",
        json={
            "observed_condition": "Good",
            "estimated_repair_lakh": 1.5,
            "inspector_role": "Village Panchayat Secretary",
            "inspector_name": "Tmt. S. Kavitha",
            "notes": "BT resurfacing & shoulder camber completed and verified via geo-tagged inspection.",
        },
    )
    assert upd_res.status_code == 200
    updated = upd_res.json()
    assert updated["condition"] == "Good"
    assert updated["vulnerability_score"] < before_score - 30.0
    assert updated["inspections"][0]["previous_score"] == before_score
    assert updated["inspections"][0]["updated_score"] == updated["vulnerability_score"]
