export type ConditionStatus = 'Good' | 'Needs Repair' | 'Critical';

export type AssetCategory =
  | 'Roads'
  | 'OHT/Water'
  | 'Anganwadis'
  | 'Drainage'
  | 'Public Buildings'
  | 'Streetlights';

export type GovernanceRole =
  | 'DRDA Project Director'
  | 'Block Development Officer (BDO)'
  | 'Village Panchayat Secretary';

export type BasemapStyle = 'dark' | 'satellite' | 'street';

export type ActiveModule = 'twin' | 'simulator' | 'ai-engine' | 'field-sync';

export type OptimizationMode = 'max_risk_reduction' | 'max_citizens_impacted';

export interface VulnerabilityBreakdown {
  age_fatigue: number;
  coastal_rainfall_exposure: number;
  maintenance_delay: number;
  condition_and_load: number;
  summary_narrative: string;
}

export interface InspectionRecord {
  id: number;
  asset_id: string;
  inspected_at: string;
  inspector_role: string;
  inspector_name: string;
  observed_condition: ConditionStatus;
  notes: string;
  photo_data_url?: string | null;
  gps_verified: boolean;
  previous_score?: number | null;
  updated_score?: number | null;
}

export interface Asset {
  asset_id: string;
  panchayat_id: string;
  panchayat_name: string;
  block_name: string;
  name: string;
  tamil_name: string;
  category: AssetCategory;
  sub_type: string;
  ward: string;
  scheme: string;
  lat: number;
  lon: number;
  path_coords?: [number, number][] | null;
  age_years: number;
  last_maintenance_date: string;
  months_since_maintenance: number;
  condition: ConditionStatus;
  population_served: number;
  estimated_repair_lakh: number;
  sanctioned_estimate_lakh: number;
  coastal_rainfall_factor: number;
  historical_defects: number;
  flagged_for_sanction: boolean;
  sanction_status: string;
  vulnerability_score: number;
  priority_roi_index: number;
  predicted_failure_months: number;
  breakdown: VulnerabilityBreakdown;
  is_anomaly: boolean;
  anomaly_type?: string | null;
  anomaly_reason?: string | null;
  anomaly_severity?: 'High' | 'Medium' | null;
  inspections: InspectionRecord[];
}

export interface WardBoundary {
  ward: string;
  ward_number: number;
  habitation_name: string;
  population: number;
  polygon: [number, number][];
  center: [number, number];
  avg_vulnerability: number;
  critical_assets: number;
  total_assets: number;
  backlog_lakh: number;
}

export interface PanchayatInfo {
  panchayat_id: string;
  name: string;
  tamil_name: string;
  block_name: string;
  district: string;
  lgd_code: string;
  center_lat: number;
  center_lon: number;
  default_zoom: number;
  population: number;
  households: number;
  wards_count: number;
  annual_grant_lakh: number;
}

export interface AnomalyItem {
  asset_id: string;
  name: string;
  panchayat_id: string;
  panchayat_name: string;
  ward: string;
  category: AssetCategory;
  scheme: string;
  vulnerability_score: number;
  estimated_repair_lakh: number;
  sanctioned_estimate_lakh: number;
  months_since_maintenance: number;
  anomaly_type: string;
  anomaly_reason: string;
  anomaly_severity: 'High' | 'Medium';
}

export interface PanchayatComparisonItem {
  panchayat_id: string;
  name: string;
  block_name: string;
  population: number;
  annual_grant_lakh: number;
  assets_count: number;
  critical_count: number;
  avg_vulnerability: number;
  health_index: number;
  backlog_lakh: number;
}

export interface AnalyticsSummary {
  panchayat_id: string;
  panchayat_name: string;
  block_name: string;
  mapped_assets: number;
  critical_alerts: number;
  needs_repair_count: number;
  good_count: number;
  village_health_index: number;
  avg_vulnerability_score: number;
  total_backlog_lakh: number;
  flagged_for_sanction_count: number;
  anomalies_detected_count: number;
  total_population_covered: number;
  model_metadata: {
    algorithm: string;
    training_records: number;
    n_estimators: number;
    validation_r2: number;
    feature_importances_pct: Record<string, number>;
  };
  category_breakdown: {
    category: AssetCategory;
    count: number;
    critical: number;
    avg_vulnerability: number;
    backlog_lakh: number;
  }[];
  scheme_breakdown: {
    scheme: string;
    assets_count: number;
    backlog_lakh: number;
    avg_vulnerability: number;
  }[];
  ward_summaries: WardBoundary[];
  panchayat_comparison: PanchayatComparisonItem[];
  anomalies: AnomalyItem[];
  recent_inspections: InspectionRecord[];
}

export interface SanctionWorkItem {
  rank: number;
  asset_id: string;
  name: string;
  panchayat_id: string;
  panchayat_name: string;
  ward: string;
  category: AssetCategory;
  scheme: string;
  condition: ConditionStatus;
  estimated_repair_lakh: number;
  before_score: number;
  after_score: number;
  risk_drop: number;
  population_served: number;
  priority_roi_index: number;
  flagged_for_sanction: boolean;
}

export interface SimulationResponse {
  panchayat_id: string;
  panchayat_name: string;
  sector: string;
  optimization_mode: OptimizationMode;
  budget_lakh: number;
  allocated_lakh: number;
  unallocated_lakh: number;
  utilization_pct: number;
  before_village_risk: number;
  after_village_risk: number;
  before_health_index: number;
  after_health_index: number;
  risk_delta: number;
  risk_reduction_pct: number;
  total_citizens_benefited: number;
  works_funded_count: number;
  eligible_works_count: number;
  ward_comparison: {
    ward: string;
    before_risk: number;
    after_risk: number;
    works_count: number;
    spend_lakh: number;
  }[];
  sector_comparison: {
    sector: string;
    before_risk: number;
    after_risk: number;
    before_health: number;
    after_health: number;
    allocated_lakh: number;
  }[];
  sanction_queue: SanctionWorkItem[];
}
