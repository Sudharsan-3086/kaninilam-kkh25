import React, { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  Award,
  CheckCircle2,
  Download,
  IndianRupee,
  Lock,
  Printer,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  TrendingDown,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import type {
  GovernanceRole,
  OptimizationMode,
  SimulationResponse,
} from '../types';

interface BudgetSimulatorProps {
  selectedPanchayatId: string;
  role: GovernanceRole;
  onBatchApproveSanctions: (assetIds: string[]) => Promise<void>;
  onJumpToAsset: (assetId: string) => void;
}

const SECTORS = [
  { id: 'All', label: 'All Sectors' },
  { id: 'OHT/Water', label: 'Water (OHT/JJM)' },
  { id: 'Roads', label: 'Roads (TNRRIS)' },
  { id: 'Anganwadis', label: 'Anganwadis' },
  { id: 'Drainage', label: 'Drainage & Tanks' },
  { id: 'Public Buildings', label: 'Public Buildings' },
  { id: 'Streetlights', label: 'Streetlights' },
];

export const BudgetSimulator: React.FC<BudgetSimulatorProps> = ({
  selectedPanchayatId,
  role,
  onBatchApproveSanctions,
  onJumpToAsset,
}) => {
  const isReadOnly = role === 'Village Panchayat Secretary';

  const [budgetLakh, setBudgetLakh] = useState<number>(22.0);
  const [sector, setSector] = useState<string>('All');
  const [mode, setMode] = useState<OptimizationMode>('max_risk_reduction');
  const [simData, setSimData] = useState<SimulationResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [approving, setApproving] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      api
        .simulateBudget({
          panchayat_id: selectedPanchayatId,
          budget_lakh: budgetLakh,
          sector,
          optimization_mode: mode,
        })
        .then((res) => {
          if (!cancelled) setSimData(res);
        })
        .catch((err) => {
          console.error('Simulation error:', err);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 90);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedPanchayatId, budgetLakh, sector, mode]);

  const handleExportCsv = () => {
    if (!simData) return;
    const headers = [
      'Rank',
      'Asset_ID',
      'Asset_Name',
      'Panchayat',
      'Ward',
      'Sector',
      'TN_Scheme',
      'Condition',
      'Est_Cost_Lakhs',
      'Before_Risk_Score',
      'Projected_Risk_Score',
      'Risk_Drop_Pts',
      'Citizens_Benefited',
      'Priority_ROI_Index',
    ];
    const rows = simData.sanction_queue.map((item) => [
      item.rank,
      item.asset_id,
      `"${item.name.replace(/"/g, '""')}"`,
      `"${item.panchayat_name}"`,
      item.ward,
      `"${item.category}"`,
      `"${item.scheme}"`,
      item.condition,
      item.estimated_repair_lakh.toFixed(2),
      item.before_score.toFixed(1),
      item.after_score.toFixed(1),
      item.risk_drop.toFixed(1),
      item.population_served,
      item.priority_roi_index.toFixed(1),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KaniNilam_GPDP_ActionPlan_${selectedPanchayatId}_${budgetLakh}L.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCommitSanctions = async () => {
    if (!simData || isReadOnly || simData.sanction_queue.length === 0) return;
    setApproving(true);
    try {
      await onBatchApproveSanctions(simData.sanction_queue.map((s) => s.asset_id));
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 space-y-5">
      {/* Printable Official Government Header (visible only when printing GPDP Action Plan) */}
      <div className="hidden print-only border-b-2 border-slate-900 pb-4 mb-4">
        <div className="text-xs font-bold uppercase tracking-widest text-slate-600">
          Government of Tamil Nadu • Rural Development &amp; Panchayat Raj Department
        </div>
        <h1 className="text-xl font-black text-slate-900 mt-1">
          DRDA Kanniyakumari — KaniNilam (KKH-25) AI-Optimized GPDP Sanction Action Plan
        </h1>
        <p className="text-xs text-slate-700 mt-1">
          Jurisdiction: <strong>{simData?.panchayat_name}</strong> | Sanction Envelope:{' '}
          <strong>₹{budgetLakh.toFixed(1)} Lakhs</strong> | Optimization:{' '}
          <strong>
            {mode === 'max_risk_reduction' ? 'Maximum Risk Reduction' : 'Maximum Citizens Impacted'}
          </strong>{' '}
          | Role: <strong>{role}</strong>
        </p>
      </div>

      {/* RBAC Read-Only Banner for Village Panchayat Secretary */}
      {isReadOnly && (
        <div className="no-print p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-300">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              <strong>RBAC Read-Only Budget View:</strong> Active role is{' '}
              <strong>Village Panchayat Secretary</strong>. Grant sliders &amp; sanction approvals are
              reserved for <strong>BDO</strong> and <strong>DRDA Project Director</strong> roles.
            </span>
          </div>
          <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
            Switch role in Top Command Bar to unlock controls
          </span>
        </div>
      )}

      {/* Executive Simulator Controls Card */}
      <div className="no-print bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-500" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Executive &ldquo;What-If&rdquo; Grant &amp; GPDP Optimizer
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                0/1 KNAPSACK DP ENGINE
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Dynamically allocates 15th Finance Commission, TNRRIS, JJM &amp; MGNREGS funds across{' '}
              <strong>{simData?.panchayat_name ?? 'selected Panchayat'}</strong>.
            </p>
          </div>

          {/* Export & Print Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!simData || simData.sanction_queue.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 transition"
            >
              <Download className="w-3.5 h-3.5 text-emerald-500" />
              <span>Export Sanction CSV</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print GPDP Action Plan</span>
            </button>
          </div>
        </div>

        {/* 3-Column Interactive Parameter Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          {/* Slider: Available Grant Budget (₹2L to ₹50L) */}
          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="budget-slider"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
              >
                <IndianRupee className="w-3.5 h-3.5 text-emerald-500" />
                Available Grant Budget
              </label>
              <span className="text-lg font-mono font-black text-emerald-600 dark:text-emerald-400">
                ₹{budgetLakh.toFixed(1)} Lakhs
              </span>
            </div>

            <input
              id="budget-slider"
              type="range"
              min={2}
              max={50}
              step={0.5}
              disabled={isReadOnly}
              value={budgetLakh}
              onChange={(e) => setBudgetLakh(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 disabled:opacity-50"
            />

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>₹2.0L Min</span>
              <div className="flex items-center gap-1.5">
                {[10, 18, 25, 40, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => setBudgetLakh(preset)}
                    className={`px-1.5 py-0.5 rounded border transition ${
                      budgetLakh === preset
                        ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/40 font-bold'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 hover:text-emerald-400 disabled:opacity-50'
                    }`}
                  >
                    ₹{preset}L
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sector Priority Filter */}
          <div className="lg:col-span-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-cyan-500" />
              Sector Priority Filter
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SECTORS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setSector(s.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition disabled:opacity-55 ${
                    sector === s.id
                      ? 'bg-cyan-600 text-white border-cyan-500'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-cyan-500/50'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optimization Mode */}
          <div className="lg:col-span-3 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Optimization Objective
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                disabled={isReadOnly}
                onClick={() => setMode('max_risk_reduction')}
                className={`px-3 py-2 rounded-xl text-left text-xs font-bold border transition disabled:opacity-55 ${
                  mode === 'max_risk_reduction'
                    ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-300 border-emerald-500'
                    : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                Max Risk Reduction (Criticality-Weighted)
              </button>
              <button
                type="button"
                disabled={isReadOnly}
                onClick={() => setMode('max_citizens_impacted')}
                className={`px-3 py-2 rounded-xl text-left text-xs font-bold border transition disabled:opacity-55 ${
                  mode === 'max_citizens_impacted'
                    ? 'bg-indigo-600/20 text-indigo-600 dark:text-indigo-300 border-indigo-500'
                    : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                Max Citizens Impacted (Beneficiary Reach)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Animated Executive Impact KPIs */}
      {simData && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Before vs After Village Risk Score */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Village Vulnerability Risk</span>
                <TrendingDown className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="text-lg font-mono text-slate-400 line-through">
                  {simData.before_village_risk.toFixed(1)}
                </span>
                <span className="text-3xl font-mono font-black text-emerald-500">
                  {simData.after_village_risk.toFixed(1)}
                </span>
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-500">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  -{simData.risk_delta.toFixed(1)} pts ({simData.risk_reduction_pct.toFixed(0)}%)
                </span>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Village Health Index climbs:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {simData.before_health_index.toFixed(1)} &rarr; {simData.after_health_index.toFixed(1)} / 100
                </strong>
              </div>
            </div>

            {/* Citizens Directly Benefited */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Citizens Directly Benefited</span>
                <Users className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="mt-2 text-3xl font-mono font-black text-slate-900 dark:text-white">
                {simData.total_citizens_benefited.toLocaleString()}
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Cumulative asset service coverage across{' '}
                <strong>{simData.works_funded_count}</strong> sanctioned works
              </div>
            </div>

            {/* Budget Utilization % */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Grant Utilization</span>
                <IndianRupee className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-mono font-black text-amber-500">
                  {simData.utilization_pct.toFixed(1)}%
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  (₹{simData.allocated_lakh.toFixed(2)}L / ₹{simData.budget_lakh.toFixed(1)}L)
                </span>
              </div>
              <div className="mt-2 w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, simData.utilization_pct)}%` }}
                />
              </div>
            </div>

            {/* Sanction Coverage */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Works Sanctioned</span>
                <Award className="w-4 h-4 text-cyan-500" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-mono font-black text-cyan-500">
                  {simData.works_funded_count}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  of {simData.eligible_works_count} eligible works
                </span>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Unallocated reserve: <strong>₹{simData.unallocated_lakh.toFixed(2)} Lakhs</strong>
              </div>
            </div>
          </div>

          {/* Recharts Visual Comparison Row */}
          <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Ward-Wise Before vs After BarChart */}
            <div className="lg:col-span-7 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Ward-Wise Vulnerability Drop (Before vs. Post-Sanction)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Lower score indicates safer infrastructure across Wards 1–6
                  </p>
                </div>
                {loading && (
                  <span className="text-[10px] font-mono text-emerald-400 animate-pulse">
                    Re-optimizing...
                  </span>
                )}
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={simData.ward_comparison} barGap={6}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="ward" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="before_risk"
                      name="Current Ward Risk"
                      fill="#f43f5e"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="after_risk"
                      name="Projected Post-Sanction Risk"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Sector Resilience RadarChart */}
            <div className="lg:col-span-5 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Sector Health Radar (0–100 Resilience)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Outer emerald polygon shows projected structural health expansion
                </p>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={simData.sector_comparison}>
                    <PolarGrid stroke="rgba(148,163,184,0.25)" />
                    <PolarAngleAxis dataKey="sector" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <PolarRadiusAxis
                      angle={30}
                      domain={[0, 100]}
                      tick={{ fill: '#64748b', fontSize: 10 }}
                    />
                    <Radar
                      name="Current Health"
                      dataKey="before_health"
                      stroke="#f59e0b"
                      fill="#f59e0b"
                      fillOpacity={0.25}
                    />
                    <Radar
                      name="Projected Health"
                      dataKey="after_health"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.42}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Auto-Generated Sanction Queue Card Deck / Official Schedule */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Auto-Generated GPDP Priority Sanction Queue ({simData.sanction_queue.length} Works)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ranked by mathematical ROI impact under ₹{budgetLakh.toFixed(1)}L ceiling
                </p>
              </div>

              {!isReadOnly && simData.sanction_queue.length > 0 && (
                <button
                  type="button"
                  disabled={approving}
                  onClick={handleCommitSanctions}
                  className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {approving
                      ? 'Syncing Sanction Flags...'
                      : role === 'DRDA Project Director'
                        ? 'Approve All Selected Works in Twin'
                        : 'Flag Queue for DRDA Sanction'}
                  </span>
                </button>
              )}
            </div>

            {simData.sanction_queue.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl">
                Increase the Available Grant Budget slider or broaden the Sector filter to fund eligible works.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {simData.sanction_queue.map((work) => (
                  <div
                    key={work.asset_id}
                    onClick={() => onJumpToAsset(work.asset_id)}
                    className="group cursor-pointer p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 transition flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold">
                          #{work.rank}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">{work.asset_id}</span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600 dark:text-slate-300 font-semibold">
                          {work.ward}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30">
                          {work.scheme}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-500 transition truncate">
                        {work.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                        <span>{work.category}</span>
                        <span>•</span>
                        <span>{work.population_served.toLocaleString()} citizens</span>
                        <span>•</span>
                        <span>ROI {work.priority_roi_index.toFixed(1)}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <div className="text-sm font-mono font-black text-amber-600 dark:text-amber-400">
                        ₹{work.estimated_repair_lakh.toFixed(2)}L
                      </div>
                      <div className="text-[11px] font-mono text-emerald-500 font-bold">
                        {work.before_score.toFixed(1)} &rarr; {work.after_score.toFixed(1)}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        (-{work.risk_drop.toFixed(1)} risk pts)
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Printable Signature Footer */}
          <div className="hidden print-only pt-8 mt-6 border-t border-slate-400 text-xs text-slate-700">
            <div className="flex justify-between">
              <div>
                <strong>Prepared via KaniNilam AI Digital Twin (KKH-25)</strong>
                <div>Scikit-Learn RandomForest + 0/1 Knapsack Optimization Verified</div>
              </div>
              <div className="text-right">
                <div>________________________________________</div>
                <div className="mt-1 font-bold">{role} • DRDA Kanniyakumari</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
