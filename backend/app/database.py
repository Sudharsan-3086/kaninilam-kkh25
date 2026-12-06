"""SQLite persistence layer with automatic zero-config seeding for KaniNilam (KKH-25)."""

from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.seed_data import PANCHAYATS, SEED_ASSETS, SEED_INSPECTIONS

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "kaninilam.db"


def get_db_path() -> Path:
    custom = os.environ.get("KANINILAM_DB_PATH")
    return Path(custom) if custom else DEFAULT_DB_PATH


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(get_db_path()), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS panchayats (
    panchayat_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tamil_name TEXT NOT NULL,
    block_name TEXT NOT NULL,
    district TEXT NOT NULL,
    lgd_code TEXT NOT NULL,
    center_lat REAL NOT NULL,
    center_lon REAL NOT NULL,
    default_zoom REAL NOT NULL,
    population INTEGER NOT NULL,
    households INTEGER NOT NULL,
    wards_count INTEGER NOT NULL,
    annual_grant_lakh REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS assets (
    asset_id TEXT PRIMARY KEY,
    panchayat_id TEXT NOT NULL,
    name TEXT NOT NULL,
    tamil_name TEXT NOT NULL,
    category TEXT NOT NULL,
    sub_type TEXT NOT NULL,
    ward TEXT NOT NULL,
    scheme TEXT NOT NULL,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    path_coords_json TEXT,
    age_years INTEGER NOT NULL,
    last_maintenance_date TEXT NOT NULL,
    months_since_maintenance INTEGER NOT NULL,
    condition TEXT NOT NULL,
    population_served INTEGER NOT NULL,
    estimated_repair_lakh REAL NOT NULL,
    sanctioned_estimate_lakh REAL NOT NULL,
    coastal_rainfall_factor REAL NOT NULL,
    historical_defects INTEGER NOT NULL DEFAULT 1,
    flagged_for_sanction INTEGER NOT NULL DEFAULT 0,
    sanction_status TEXT NOT NULL DEFAULT 'Monitoring',
    FOREIGN KEY (panchayat_id) REFERENCES panchayats(panchayat_id)
);

CREATE TABLE IF NOT EXISTS inspections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id TEXT NOT NULL,
    inspected_at TEXT NOT NULL,
    inspector_role TEXT NOT NULL,
    inspector_name TEXT NOT NULL,
    observed_condition TEXT NOT NULL,
    notes TEXT NOT NULL,
    photo_data_url TEXT,
    gps_verified INTEGER NOT NULL DEFAULT 1,
    previous_score REAL,
    updated_score REAL,
    FOREIGN KEY (asset_id) REFERENCES assets(asset_id)
);
"""


def init_and_seed_db(force_reset: bool = False) -> None:
    conn = get_connection()
    try:
        cur = conn.cursor()
        if force_reset:
            cur.executescript(
                """
                DROP TABLE IF EXISTS inspections;
                DROP TABLE IF EXISTS assets;
                DROP TABLE IF EXISTS panchayats;
                """
            )
        cur.executescript(SCHEMA_SQL)

        cur.execute("SELECT COUNT(*) AS cnt FROM panchayats")
        count = int(cur.fetchone()["cnt"])
        if count == 0:
            for p in PANCHAYATS:
                cur.execute(
                    """
                    INSERT INTO panchayats (
                        panchayat_id, name, tamil_name, block_name, district, lgd_code,
                        center_lat, center_lon, default_zoom, population, households,
                        wards_count, annual_grant_lakh
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        p["panchayat_id"],
                        p["name"],
                        p["tamil_name"],
                        p["block_name"],
                        p["district"],
                        p["lgd_code"],
                        p["center_lat"],
                        p["center_lon"],
                        p["default_zoom"],
                        p["population"],
                        p["households"],
                        p["wards_count"],
                        p["annual_grant_lakh"],
                    ),
                )

            for a in SEED_ASSETS:
                cur.execute(
                    """
                    INSERT INTO assets (
                        asset_id, panchayat_id, name, tamil_name, category, sub_type,
                        ward, scheme, lat, lon, path_coords_json, age_years,
                        last_maintenance_date, months_since_maintenance, condition,
                        population_served, estimated_repair_lakh, sanctioned_estimate_lakh,
                        coastal_rainfall_factor, historical_defects, flagged_for_sanction,
                        sanction_status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        a["asset_id"],
                        a["panchayat_id"],
                        a["name"],
                        a["tamil_name"],
                        a["category"],
                        a["sub_type"],
                        a["ward"],
                        a["scheme"],
                        a["lat"],
                        a["lon"],
                        json.dumps(a["path_coords"]) if a.get("path_coords") else None,
                        a["age_years"],
                        a["last_maintenance_date"],
                        a["months_since_maintenance"],
                        a["condition"],
                        a["population_served"],
                        a["estimated_repair_lakh"],
                        a["sanctioned_estimate_lakh"],
                        a["coastal_rainfall_factor"],
                        a.get("historical_defects", 1),
                        1 if a.get("flagged_for_sanction") else 0,
                        a.get("sanction_status", "Monitoring"),
                    ),
                )

            for ins in SEED_INSPECTIONS:
                cur.execute(
                    """
                    INSERT INTO inspections (
                        asset_id, inspected_at, inspector_role, inspector_name,
                        observed_condition, notes, photo_data_url, gps_verified,
                        previous_score, updated_score
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        ins["asset_id"],
                        ins["inspected_at"],
                        ins["inspector_role"],
                        ins["inspector_name"],
                        ins["observed_condition"],
                        ins["notes"],
                        ins.get("photo_data_url"),
                        1 if ins.get("gps_verified", True) else 0,
                        ins.get("previous_score"),
                        ins.get("updated_score"),
                    ),
                )

            conn.commit()
    finally:
        conn.close()


def fetch_panchayats() -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute("SELECT * FROM panchayats ORDER BY CASE panchayat_id WHEN 'thovalai' THEN 1 WHEN 'suchindram' THEN 2 ELSE 3 END").fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def fetch_raw_assets(panchayat_id: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        query = """
            SELECT a.*, p.name AS panchayat_name, p.block_name AS block_name
            FROM assets a
            JOIN panchayats p ON a.panchayat_id = p.panchayat_id
        """
        params: tuple = ()
        if panchayat_id and panchayat_id != "all":
            query += " WHERE a.panchayat_id = ?"
            params = (panchayat_id,)

        rows = conn.execute(query, params).fetchall()
        insp_rows = conn.execute(
            "SELECT * FROM inspections ORDER BY inspected_at DESC, id DESC"
        ).fetchall()

        inspections_by_asset: Dict[str, List[Dict[str, Any]]] = {}
        for ir in insp_rows:
            d = dict(ir)
            d["gps_verified"] = bool(d["gps_verified"])
            inspections_by_asset.setdefault(d["asset_id"], []).append(d)

        result: List[Dict[str, Any]] = []
        for r in rows:
            d = dict(r)
            raw_path = d.pop("path_coords_json", None)
            d["path_coords"] = json.loads(raw_path) if raw_path else None
            d["flagged_for_sanction"] = bool(d["flagged_for_sanction"])
            d["inspections"] = inspections_by_asset.get(d["asset_id"], [])
            result.append(d)
        return result
    finally:
        conn.close()


def fetch_single_raw_asset(asset_id: str) -> Optional[Dict[str, Any]]:
    conn = get_connection()
    try:
        row = conn.execute(
            """
            SELECT a.*, p.name AS panchayat_name, p.block_name AS block_name
            FROM assets a
            JOIN panchayats p ON a.panchayat_id = p.panchayat_id
            WHERE a.asset_id = ?
            """,
            (asset_id,),
        ).fetchone()
        if not row:
            return None
        d = dict(row)
        raw_path = d.pop("path_coords_json", None)
        d["path_coords"] = json.loads(raw_path) if raw_path else None
        d["flagged_for_sanction"] = bool(d["flagged_for_sanction"])

        insp_rows = conn.execute(
            "SELECT * FROM inspections WHERE asset_id = ? ORDER BY inspected_at DESC, id DESC",
            (asset_id,),
        ).fetchall()
        d["inspections"] = [
            {**dict(ir), "gps_verified": bool(ir["gps_verified"])} for ir in insp_rows
        ]
        return d
    finally:
        conn.close()


def fetch_recent_inspections(panchayat_id: Optional[str] = None, limit: int = 10) -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        if panchayat_id and panchayat_id != "all":
            rows = conn.execute(
                """
                SELECT i.*
                FROM inspections i
                JOIN assets a ON i.asset_id = a.asset_id
                WHERE a.panchayat_id = ?
                ORDER BY i.inspected_at DESC, i.id DESC
                LIMIT ?
                """,
                (panchayat_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM inspections ORDER BY inspected_at DESC, id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [{**dict(r), "gps_verified": bool(r["gps_verified"])} for r in rows]
    finally:
        conn.close()
