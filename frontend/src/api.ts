import type {
  AnalyticsSummary,
  Asset,
  ConditionStatus,
  OptimizationMode,
  PanchayatInfo,
  SimulationResponse,
} from './types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const urlsToTry = API_BASE ? [`${API_BASE}${path}`] : [path, `http://127.0.0.1:8000${path}`];
  let lastError: unknown = null;

  for (const url of urlsToTry) {
    try {
      const res = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers || {}),
        },
        ...init,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`HTTP ${res.status}: ${text}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Backend API unreachable');
}

export const api = {
  getPanchayats: () => requestJson<PanchayatInfo[]>('/api/panchayats'),

  getAssets: (panchayatId: string) =>
    requestJson<Asset[]>(`/api/assets?panchayat_id=${encodeURIComponent(panchayatId)}`),

  getAnalyticsSummary: (panchayatId: string) =>
    requestJson<AnalyticsSummary>(
      `/api/analytics/summary?panchayat_id=${encodeURIComponent(panchayatId)}`
    ),

  simulateBudget: (params: {
    panchayat_id: string;
    budget_lakh: number;
    sector: string;
    optimization_mode: OptimizationMode;
  }) =>
    requestJson<SimulationResponse>('/api/simulate', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  submitInspection: (
    assetId: string,
    payload: {
      observed_condition: ConditionStatus;
      estimated_repair_lakh?: number;
      inspector_role: string;
      inspector_name: string;
      notes: string;
      photo_data_url?: string | null;
      gps_lat?: number;
      gps_lon?: number;
    }
  ) =>
    requestJson<Asset>(`/api/assets/${encodeURIComponent(assetId)}/inspect`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  flagForSanction: (
    assetId: string,
    payload: {
      flagged: boolean;
      sanction_status?: string;
      actor_role: string;
      note?: string;
    }
  ) =>
    requestJson<Asset>(`/api/assets/${encodeURIComponent(assetId)}/flag`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetDemo: () =>
    requestJson<{ status: string; message: string }>('/api/demo/reset', {
      method: 'POST',
    }),
};
