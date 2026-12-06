import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor

CONDITION_MAP = {"Good": 1, "Needs Repair": 2, "Critical": 3}

def train_vulnerability_model() -> RandomForestRegressor:
    """Trains a lightweight ML model on synthetic historical rural asset records."""
    rng = np.random.default_rng(42)
    n = 400
    age = rng.integers(1, 25, n)
    maint = rng.integers(1, 48, n)
    cond = rng.integers(1, 4, n)
    pop = rng.integers(100, 2500, n)
    rain = rng.uniform(0.3, 1.0, n)

    # Underlying ground-truth risk formula with realistic noise
    risk = (
        1.5 * age
        + 0.75 * maint
        + 14.0 * cond
        + 0.004 * pop
        + 15.0 * rain
        + rng.normal(0, 3.0, n)
    )
    risk = np.clip(risk, 5, 99)

    X = np.column_stack([age, maint, cond, pop, rain])
    model = RandomForestRegressor(n_estimators=80, max_depth=6, random_state=42)
    model.fit(X, risk)
    return model

def score_assets(df: pd.DataFrame, model: RandomForestRegressor) -> pd.DataFrame:
    scored = df.copy()
    X = np.column_stack([
        scored["age_yrs"],
        scored["months_since_maint"],
        scored["condition"].map(CONDITION_MAP).fillna(2),
        scored["pop_served"],
        scored["coastal_rain_factor"],
    ])
    scored["vulnerability_score"] = np.round(model.predict(X), 1)
    # Priority ROI = (Vulnerability * Population Impact) / Repair Cost
    scored["roi_index"] = np.round(
        (scored["vulnerability_score"] * np.log1p(scored["pop_served"])) / scored["est_repair_lakh"],
        1,
    )
    return scored.sort_values("vulnerability_score", ascending=False).reset_index(drop=True)

def simulate_budget(df: pd.DataFrame, budget_lakh: float, focus_type: str = "All"):
    """Greedy ROI optimizer: selects highest-impact works within budget."""
    candidates = df[df["condition"] != "Good"].copy()
    if focus_type != "All":
        candidates = candidates[candidates["type"] == focus_type]

    candidates = candidates.sort_values("roi_index", ascending=False)

    selected_ids = []
    spent = 0.0
    for _, row in candidates.iterrows():
        if spent + row["est_repair_lakh"] <= budget_lakh:
            selected_ids.append(row["asset_id"])
            spent += row["est_repair_lakh"]

    projected = df.copy()
    mask = projected["asset_id"].isin(selected_ids)
    projected.loc[mask, "projected_score"] = np.maximum(12.0, projected.loc[mask, "vulnerability_score"] * 0.25)
    projected.loc[~mask, "projected_score"] = projected.loc[~mask, "vulnerability_score"]

    return selected_ids, round(spent, 2), projected