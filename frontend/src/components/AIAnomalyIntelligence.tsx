import React from 'react';
import {
  AlertOctagon,
  ArrowUpRight,
  BarChart3,
  Building,
  CheckCircle2,
  Cpu,
  GitCompare,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary } from '../types';

interface AIAnomalyIntelligenceProps {
  summary: AnalyticsSummary | null;
  onSelectPanchayat: (id: string) => void;
  onJumpToAsset: (assetId: string) => void;
}

const FEATURE_LABELS: Record<string, string> = {
  condition_severity: 'Field Condition Severity',
  months_since_maintenance: 'Maintenance Delay (Months)',
  coastal_rainfall_exposure: 'Monsoon & Coastal Exposure',
  historical_defects: 'Historical Distress Frequency',
  age_years: 'Structural Asset Age',
  log_population_served: 'Population Usage Load',
};

export const AIAnomalyIntelligence: React.FC<AIAnomalyIntelligenceProps> = ({
  summary,
  onSelectPanchayat,
  onJumpToAsset,
}) => {
  if (!summary) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
        Loading ML Telemetry &amp; Anomaly Engine...
      </div>
    );
  }

  const featureChartData = Object.entries(summary.model_metadata.feature_importances_pct)
    .map(([key, pct]) => ({
      feature: FEATURE_LABELS[key] || key,
      importance: pct,
    }))
    .sort((a, b) => b.importance - a.importance);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 space-y-5">
      {/* Top ML Engine Telemetry Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-500" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              AI Vulnerability Engine &amp; Stalled-Work Anomaly Detector
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
              LIVE INFERENCE
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {summary.model_metadata.algorithm} • Trained on{' '}
            <strong>{summary.model_metadata.training_records}</strong> synthetic Tamil Nadu rural
            asset degradation records ({summary.model_metadata.n_estimators} trees)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-right">
            <div className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-300">
              Validation R&sup2; Score
            </div>
            <div className="text-xl font-mono font-black text-emerald-500">
              {(summary.model_metadata.validation_r2 * 100).toFixed(1)}%
            </div>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-violet-500/10 border border-violet-500/30 text-right">
            <div className="text-[10px] uppercase font-bold text-violet-600 dark:text-violet-300">
              Anomalies Flagged
            </div>
            <div className="text-xl font-mono font-black text-violet-500">
              {summary.anomalies_detected_count}
            </div>
          </div>
        </div>
      </div>

      {/* Anomaly / Stalled-Work Watchlist + Feature Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Anomaly & Cost-Overrun Watchlist */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-violet-500" />
                Anomaly, Stalled-Work &amp; Cost-Overrun Watchlist
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Assets with disproportionate maintenance gaps, premature failure, or estimate overruns
              </p>
            </div>
          </div>

          {summary.anomalies.length === 0 ? (
            <div className="p-6 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Zero governance or maintenance anomalies detected in this scope.
            </div>
          ) : (
            <div className="space-y-2.5">
              {summary.anomalies.map((anom) => (
                <div
                  key={anom.asset_id}
                  onClick={() => onJumpToAsset(anom.asset_id)}
                  className="cursor-pointer group p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-violet-500/30 hover:border-violet-400 transition space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                          anom.anomaly_severity === 'High'
                            ? 'bg-rose-500/20 text-rose-500 border border-rose-500/40'
                            : 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                        }`}
                      >
                        {anom.anomaly_severity} Risk
                      </span>
                      <span className="text-xs font-bold text-violet-600 dark:text-violet-300">
                        {anom.anomaly_type}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-rose-500 flex items-center gap-1">
                      Score {anom.vulnerability_score.toFixed(1)}
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-70 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                    </span>
                  </div>

                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {anom.asset_id} — {anom.name}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{anom.anomaly_reason}</p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                    <span>{anom.panchayat_name}</span>
                    <span>•</span>
                    <span>{anom.ward}</span>
                    <span>•</span>
                    <span>{anom.scheme}</span>
                    <span>•</span>
                    <span>
                      Est ₹{anom.estimated_repair_lakh.toFixed(1)}L (Norm ₹
                      {anom.sanctioned_estimate_lakh.toFixed(1)}L)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Feature Importance & Scheme Backlog */}
        <div className="lg:col-span-5 space-y-5">
          {/* Feature Importance Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2 mb-1">
              <BarChart3 className="w-4 h-4 text-emerald-500" />
              RandomForest Feature Importances (%)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
              Learned global weights driving KaniNilam vulnerability predictions
            </p>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={featureChartData} layout="vertical" margin={{ left: 16, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} unit="%" />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={150}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="importance" name="Weight (%)" radius={[0, 6, 6, 0]}>
                    {featureChartData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={index === 0 ? '#f43f5e' : index === 1 ? '#f59e0b' : '#10b981'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Scheme-Wise Repair Backlog */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-500" />
              Tamil Nadu Rural Scheme Backlog Matrix
            </h3>
            <div className="space-y-2">
              {summary.scheme_breakdown.map((sch) => (
                <div
                  key={sch.scheme}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100">{sch.scheme}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {sch.assets_count} mapped assets • Avg Risk {sch.avg_vulnerability.toFixed(1)}
                    </div>
                  </div>
                  <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                    ₹{sch.backlog_lakh.toFixed(1)}L
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* DRDA / BDO Cross-Panchayat Benchmark Deck */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-cyan-500" />
              DRDA &amp; Block Comparison (Thovalai &amp; Agastheeswaram Pilot Clusters)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any Panchayat card to switch the Spatial Digital Twin immediately
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {summary.panchayat_comparison.map((p) => (
            <button
              key={p.panchayat_id}
              type="button"
              onClick={() => onSelectPanchayat(p.panchayat_id)}
              className={`text-left p-4 rounded-2xl border transition hover:border-emerald-500 ${
                summary.panchayat_id === p.panchayat_id
                  ? 'bg-emerald-500/10 border-emerald-500'
                  : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-500 font-bold flex items-center gap-1">
                  <Building className="w-3 h-3" />
                  {p.block_name}
                </span>
                <span className="text-xs font-mono font-bold text-rose-500 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {p.critical_count} Critical
                </span>
              </div>

              <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                {p.name}
              </div>

              <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-[10px] text-slate-500">Health Index</div>
                  <div className="font-mono font-bold text-emerald-500">
                    {p.health_index.toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Backlog</div>
                  <div className="font-mono font-bold text-amber-500">
                    ₹{p.backlog_lakh.toFixed(1)}L
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Annual Grant</div>
                  <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    ₹{p.annual_grant_lakh.toFixed(1)}L
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
