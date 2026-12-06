from typing import List, Literal, Optional
from pydantic import BaseModel, Field

ConditionLiteral = Literal["Good", "Needs Repair", "Critical"]
OptimizationModeLiteral = Literal["max_risk_reduction", "max_citizens_impacted"]


class VulnerabilityBreakdown(BaseModel):
    age_fatigue: float
    coastal_rainfall_exposure: float
    maintenance_delay: float
    condition_and_load: float
    summary_narrative: str


class InspectionRecord(BaseModel):
    id: int
    asset_id: str
    inspected_at: str
    inspector_role: str
    inspector_name: str
    observed_condition: str
    notes: str
    photo_data_url: Optional[str] = None
    gps_verified: bool = True
    previous_score: Optional[float] = None
    updated_score: Optional[float] = None


class AssetResponse(BaseModel):
    asset_id: str
    panchayat_id: str
    panchayat_name: str
    block_name: str
    name: str
    tamil_name: str
    category: str
    sub_type: str
    ward: str
    scheme: str
    lat: float
    lon: float
    path_coords: Optional[List[List[float]]] = None
    age_years: int
    last_maintenance_date: str
    months_since_maintenance: int
    condition: ConditionLiteral
    population_served: int
    estimated_repair_lakh: float
    sanctioned_estimate_lakh: float
    coastal_rainfall_factor: float
    historical_defects: int
    flagged_for_sanction: bool
    sanction_status: str
    vulnerability_score: float
    priority_roi_index: float
    predicted_failure_months: int
    breakdown: VulnerabilityBreakdown
    is_anomaly: bool
    anomaly_type: Optional[str] = None
    anomaly_reason: Optional[str] = None
    anomaly_severity: Optional[str] = None
    inspections: List[InspectionRecord] = Field(default_factory=list)


class WardBoundary(BaseModel):
    ward: str
    ward_number: int
    habitation_name: str
    population: int
    polygon: List[List[float]]
    center: List[float]
    avg_vulnerability: float
    critical_assets: int
    total_assets: int
    backlog_lakh: float


class PanchayatInfo(BaseModel):
    panchayat_id: str
    name: str
    tamil_name: str
    block_name: str
    district: str
    lgd_code: str
    center_lat: float
    center_lon: float
    default_zoom: float
    population: int
    households: int
    wards_count: int
    annual_grant_lakh: float


class InspectionCreateRequest(BaseModel):
    observed_condition: ConditionLiteral
    estimated_repair_lakh: Optional[float] = Field(default=None, ge=0.2, le=100.0)
    inspector_role: str = "Village Panchayat Secretary"
    inspector_name: str = "Tmt. S. Kavitha (VP Secretary)"
    notes: str = ""
    photo_data_url: Optional[str] = None
    gps_lat: Optional[float] = None
    gps_lon: Optional[float] = None


class FlagSanctionRequest(BaseModel):
    flagged: bool
    sanction_status: Optional[str] = None
    actor_role: str = "DRDA Project Director"
    note: Optional[str] = None


class AnalyticsSummaryResponse(BaseModel):
    panchayat_id: str
    panchayat_name: str
    block_name: str
    mapped_assets: int
    critical_alerts: int
    needs_repair_count: int
    good_count: int
    village_health_index: float
    avg_vulnerability_score: float
    total_backlog_lakh: float
    flagged_for_sanction_count: int
    anomalies_detected_count: int
    total_population_covered: int
    model_metadata: dict
    category_breakdown: List[dict]
    scheme_breakdown: List[dict]
    ward_summaries: List[WardBoundary]
    panchayat_comparison: List[dict]
    anomalies: List[dict]
    recent_inspections: List[InspectionRecord]


class SimulationRequest(BaseModel):
    panchayat_id: str = "thovalai"
    budget_lakh: float = Field(default=18.0, ge=2.0, le=120.0)
    sector: str = "All"
    optimization_mode: OptimizationModeLiteral = "max_risk_reduction"


class SimulationResponse(BaseModel):
    panchayat_id: str
    panchayat_name: str
    sector: str
    optimization_mode: OptimizationModeLiteral
    budget_lakh: float
    allocated_lakh: float
    unallocated_lakh: float
    utilization_pct: float
    before_village_risk: float
    after_village_risk: float
    before_health_index: float
    after_health_index: float
    risk_delta: float
    risk_reduction_pct: float
    total_citizens_benefited: int
    works_funded_count: int
    eligible_works_count: int
    ward_comparison: List[dict]
    sector_comparison: List[dict]
    sanction_queue: List[dict]
