import React, { useState } from 'react';
import {
  AlertOctagon,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Flag,
  IndianRupee,
  MapPin,
  ShieldAlert,
  Smartphone,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { Asset, GovernanceRole } from '../types';

interface AssetDetailDrawerProps {
  asset: Asset | null;
  role: GovernanceRole;
  onClose: () => void;
  onToggleFlag: (asset: Asset) => Promise<void>;
  onOpenFieldSync: (asset: Asset) => void;
}

export const AssetDetailDrawer: React.FC<AssetDetailDrawerProps> = ({
  asset,
  role,
  onClose,
  onToggleFlag,
  onOpenFieldSync,
}) => {
  const [submittingFlag, setSubmittingFlag] = useState(false);

  if (!asset) return null;

  const scoreColor =
    asset.condition === 'Critical'
      ? 'text-rose-500 border-rose-500/40 bg-rose-500/10'
      : asset.condition === 'Needs Repair'
        ? 'text-amber-500 border-amber-500/40 bg-amber-500/10'
        : 'text-emerald-500 border-emerald-500/40 bg-emerald-500/10';

  const breakdownItems = [
    {
      label: 'Maintenance Delay Penalty',
      pts: asset.breakdown.maintenance_delay,
      color: 'bg-rose-500',
    },
    {
      label: 'Coastal & Monsoon Rainfall Exposure',
      pts: asset.breakdown.coastal_rainfall_exposure,
      color: 'bg-amber-500',
    },
    {
      label: 'Field Condition & Usage Stress',
      pts: asset.breakdown.condition_and_load,
      color: 'bg-indigo-500',
    },
    {
      label: 'Structural Age Fatigue',
      pts: asset.breakdown.age_fatigue,
      color: 'bg-cyan-500',
    },
  ];

  const handleFlagClick = async () => {
    setSubmittingFlag(true);
    try {
      await onToggleFlag(asset);
    } finally {
      setSubmittingFlag(false);
    }
  };

  return (
    <aside className="no-print absolute top-0 right-0 bottom-0 w-full sm:w-[430px] bg-white/98 dark:bg-slate-950/98 backdrop-blur-xl border-l border-slate-200 dark:border-slate-800 shadow-2xl z-20 flex flex-col overflow-hidden">
      {/* Drawer Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
              {asset.asset_id}
            </span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              {asset.ward}
            </span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
              {asset.scheme}
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
            {asset.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {asset.tamil_name} • <span className="font-medium">{asset.sub_type}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800"
          title="Close Asset Drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Drawer Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* AI Vulnerability Score Hero Card */}
        <div className={`p-3.5 rounded-2xl border ${scoreColor} flex items-center justify-between gap-3`}>
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
              <Cpu className="w-3.5 h-3.5" />
              <span>AI Vulnerability Score</span>
            </div>
            <div className="text-3xl font-mono font-black mt-0.5">
              {asset.vulnerability_score.toFixed(1)}
              <span className="text-xs font-normal opacity-75"> / 100</span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
              Condition: <strong>{asset.condition}</strong> • Status:{' '}
              <strong>{asset.sanction_status}</strong>
            </div>
          </div>

          <div className="text-right shrink-0 space-y-1">
            <div className="px-2.5 py-1 rounded-lg bg-slate-900/80 text-white font-mono text-xs">
              ROI: <span className="font-bold text-emerald-400">{asset.priority_roi_index}</span>
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              Est. Window: ~{asset.predicted_failure_months} mos
            </div>
          </div>
        </div>

        {/* Anomaly Callout if Detected */}
        {asset.is_anomaly && (
          <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/35 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-violet-600 dark:text-violet-300">
              <AlertOctagon className="w-4 h-4 shrink-0" />
              <span>ML Anomaly Alert: {asset.anomaly_type}</span>
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {asset.anomaly_reason}
            </p>
          </div>
        )}

        {/* Governance Metadata Grid */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3" /> Asset Age
            </div>
            <div className="font-mono font-bold text-sm text-slate-900 dark:text-white mt-0.5">
              {asset.age_years} Years
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Calendar className="w-3 h-3" /> Last Maintenance
            </div>
            <div className="font-mono font-bold text-sm text-slate-900 dark:text-white mt-0.5">
              {asset.last_maintenance_date}
            </div>
            <div className="text-[10px] text-slate-500">
              ({asset.months_since_maintenance} months ago)
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Users className="w-3 h-3" /> Population Served
            </div>
            <div className="font-mono font-bold text-sm text-slate-900 dark:text-white mt-0.5">
              {asset.population_served.toLocaleString()} Citizens
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <IndianRupee className="w-3 h-3" /> Est. Repair Cost
            </div>
            <div className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400 mt-0.5">
              ₹{asset.estimated_repair_lakh.toFixed(2)} Lakhs
            </div>
            <div className="text-[10px] text-slate-500">
              Norm: ₹{asset.sanctioned_estimate_lakh.toFixed(1)}L
            </div>
          </div>
        </div>

        {/* Explainable AI (XAI) Factor Breakdown */}
        <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              Explainable AI Risk Attribution
            </h3>
            <span className="text-[10px] font-mono text-slate-500">RandomForest XAI</span>
          </div>

          <div className="space-y-2">
            {breakdownItems.map((b) => {
              const pct = Math.min(100, Math.round((b.pts / Math.max(1, asset.vulnerability_score)) * 100));
              return (
                <div key={b.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{b.label}</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      +{b.pts.toFixed(1)} pts ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full rounded-full ${b.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
            {asset.breakdown.summary_narrative}
          </p>
        </div>

        {/* Geo Coordinates Strip */}
        <div className="px-3 py-2 rounded-xl bg-slate-100/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-500" />
            {asset.panchayat_name}
          </span>
          <span>
            {asset.lat.toFixed(4)}°N, {asset.lon.toFixed(4)}°E
          </span>
        </div>

        {/* Audit Timeline of Past Inspections */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-cyan-500" />
            Inspection &amp; Sanction Audit Timeline ({asset.inspections.length})
          </h3>

          {asset.inspections.length === 0 ? (
            <div className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              Baseline satellite &amp; Panchayat asset register entry verified. No field updates logged yet.
            </div>
          ) : (
            <div className="space-y-2.5 pl-2 border-l-2 border-slate-300 dark:border-slate-800">
              {asset.inspections.map((ins) => (
                <div
                  key={ins.id}
                  className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {ins.inspector_name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {ins.inspected_at.slice(0, 16)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {ins.observed_condition}
                    </span>
                    {ins.gps_verified && (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                        <CheckCircle2 className="w-3 h-3" /> GPS Verified
                      </span>
                    )}
                    {ins.previous_score != null && ins.updated_score != null && (
                      <span className="text-amber-600 dark:text-amber-300">
                        ML Score: {ins.previous_score.toFixed(1)} &rarr; {ins.updated_score.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{ins.notes}</p>
                  {ins.photo_data_url && (
                    <img
                      src={ins.photo_data_url}
                      alt="Geo-tagged inspection evidence"
                      className="mt-1.5 rounded-lg max-h-32 w-full object-cover border border-slate-300 dark:border-slate-700"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Drawer Footer Actions */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          disabled={submittingFlag}
          onClick={handleFlagClick}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition border ${
            asset.flagged_for_sanction
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40 hover:bg-amber-500/25'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          <span>
            {asset.flagged_for_sanction
              ? 'Flagged for Priority Sanction (Unflag)'
              : role === 'DRDA Project Director'
                ? 'Approve Priority DRDA Sanction'
                : 'Flag for Priority Sanction'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenFieldSync(asset)}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 border border-slate-700 transition"
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
          <span>Field Update</span>
        </button>
      </div>
    </aside>
  );
};
