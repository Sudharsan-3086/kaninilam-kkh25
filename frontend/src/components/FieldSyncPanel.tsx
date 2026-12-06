import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  MapPin,
  Radio,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Upload,
  Wifi,
} from 'lucide-react';
import type {
  Asset,
  ConditionStatus,
  GovernanceRole,
  InspectionRecord,
} from '../types';

interface FieldSyncPanelProps {
  assets: Asset[];
  initialAssetId?: string | null;
  role: GovernanceRole;
  recentInspections: InspectionRecord[];
  onSubmitInspection: (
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
  ) => Promise<{ beforeScore: number; updatedAsset: Asset }>;
  onViewOnMap: (asset: Asset) => void;
}

const DEFAULT_INSPECTOR_BY_ROLE: Record<GovernanceRole, string> = {
  'Village Panchayat Secretary': 'Tmt. S. Kavitha (VP Secretary)',
  'Block Development Officer (BDO)': 'Thiru. M. Senthilkumar (BDO)',
  'DRDA Project Director': 'DRDA Technical Inspection Cell',
};

const QUICK_NOTES: Record<ConditionStatus, string> = {
  Good: 'Rehabilitation & preventive maintenance completed as per TN-RDPR norms; geo-tagged site verification passed.',
  'Needs Repair':
    'Moderate surface wear and monsoon runoff weathering observed during ward walk; scheduled for upcoming GPDP cycle.',
  Critical:
    'Severe post-monsoon structural distress verified on ground; immediate priority sanction & safety barricading advised.',
};

function generateGeoStampedCanvasPhoto(
  asset: Asset,
  condition: ConditionStatus
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Civic field photo backdrop
  const grad = ctx.createLinearGradient(0, 0, 640, 360);
  if (condition === 'Good') {
    grad.addColorStop(0, '#064e3b');
    grad.addColorStop(1, '#0f172a');
  } else if (condition === 'Needs Repair') {
    grad.addColorStop(0, '#78350f');
    grad.addColorStop(1, '#0f172a');
  } else {
    grad.addColorStop(0, '#881337');
    grad.addColorStop(1, '#0f172a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 360);

  // Subtle engineering survey grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 640; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 360);
    ctx.stroke();
  }
  for (let y = 0; y < 360; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(640, y);
    ctx.stroke();
  }

  // Center reticle
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(270, 120, 100, 70);

  // Title text
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`FIELD EVIDENCE • ${asset.asset_id}`, 28, 52);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '15px sans-serif';
  ctx.fillText(asset.name.slice(0, 50), 28, 82);

  ctx.fillStyle =
    condition === 'Good' ? '#34d399' : condition === 'Needs Repair' ? '#fbbf24' : '#fb7185';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`VERIFIED STATUS: ${condition.toUpperCase()}`, 28, 165);

  // Bottom GPS Watermark Strip
  ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
  ctx.fillRect(0, 282, 640, 78);

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(
    `GPS LOCK: ${asset.lat.toFixed(5)}° N, ${asset.lon.toFixed(5)}° E  (±2.4m)`,
    24,
    312
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px monospace';
  ctx.fillText(
    `${asset.panchayat_name} • ${asset.ward} • ${new Date().toISOString().slice(0, 19).replace('T', ' ')} IST`,
    24,
    338
  );

  return canvas.toDataURL('image/jpeg', 0.85);
}

export const FieldSyncPanel: React.FC<FieldSyncPanelProps> = ({
  assets,
  initialAssetId,
  role,
  recentInspections,
  onSubmitInspection,
  onViewOnMap,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedAssetId, setSelectedAssetId] = useState<string>(
    initialAssetId || assets[0]?.asset_id || ''
  );
  const [condition, setCondition] = useState<ConditionStatus>('Good');
  const [repairCostLakh, setRepairCostLakh] = useState<string>('1.5');
  const [inspectorName, setInspectorName] = useState<string>(DEFAULT_INSPECTOR_BY_ROLE[role]);
  const [notes, setNotes] = useState<string>(QUICK_NOTES.Good);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [lastSyncResult, setLastSyncResult] = useState<{
    beforeScore: number;
    updatedAsset: Asset;
  } | null>(null);

  useEffect(() => {
    setInspectorName(DEFAULT_INSPECTOR_BY_ROLE[role]);
  }, [role]);

  useEffect(() => {
    if (initialAssetId && assets.some((a) => a.asset_id === initialAssetId)) {
      setSelectedAssetId(initialAssetId);
    } else if (assets.length > 0 && !assets.some((a) => a.asset_id === selectedAssetId)) {
      setSelectedAssetId(assets[0].asset_id);
    }
  }, [initialAssetId, assets]);

  const currentAsset = assets.find((a) => a.asset_id === selectedAssetId) || assets[0];

  useEffect(() => {
    if (!currentAsset) return;
    // Suggest realistic opposite transition for compelling live demo
    const suggested: ConditionStatus = currentAsset.condition === 'Critical' ? 'Good' : 'Critical';
    setCondition(suggested);
    setRepairCostLakh(
      suggested === 'Good'
        ? Math.max(0.8, +(currentAsset.sanctioned_estimate_lakh * 0.35).toFixed(1)).toString()
        : currentAsset.estimated_repair_lakh.toFixed(1)
    );
    setNotes(QUICK_NOTES[suggested]);
  }, [currentAsset?.asset_id]);

  const handleConditionPick = (cond: ConditionStatus) => {
    setCondition(cond);
    setNotes(QUICK_NOTES[cond]);
    if (currentAsset) {
      if (cond === 'Good') {
        setRepairCostLakh(
          Math.max(0.8, +(currentAsset.sanctioned_estimate_lakh * 0.35).toFixed(1)).toString()
        );
      } else if (cond === 'Critical') {
        setRepairCostLakh(
          Math.max(
            currentAsset.estimated_repair_lakh,
            +(currentAsset.sanctioned_estimate_lakh * 1.15).toFixed(1)
          ).toString()
        );
      } else {
        setRepairCostLakh(currentAsset.estimated_repair_lakh.toFixed(1));
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSimulateGeoPhoto = () => {
    if (!currentAsset) return;
    const stamped = generateGeoStampedCanvasPhoto(currentAsset, condition);
    setPhotoPreview(stamped);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAsset) return;
    setSubmitting(true);
    try {
      const parsedCost = parseFloat(repairCostLakh);
      const res = await onSubmitInspection(currentAsset.asset_id, {
        observed_condition: condition,
        estimated_repair_lakh: Number.isFinite(parsedCost) ? parsedCost : undefined,
        inspector_role: role,
        inspector_name: inspectorName,
        notes,
        photo_data_url: photoPreview,
        gps_lat: currentAsset.lat,
        gps_lon: currentAsset.lon,
      });
      setLastSyncResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Authentic Mobile Field Sync Terminal */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 rounded-3xl shadow-xl overflow-hidden">
          {/* Simulated Mobile Status Top Bar */}
          <div className="bg-slate-950 text-slate-200 px-5 py-3 flex items-center justify-between text-[11px] font-mono border-b border-slate-800">
            <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              KANINILAM FIELD APP v2.5
            </span>
            <span className="flex items-center gap-2 text-slate-400">
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              SQLite + ML Live Sync
            </span>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-500" />
                  Geo-Tagged Field Inspection Form
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Logged Role: <strong>{role}</strong>
                </p>
              </div>
              {currentAsset && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 font-mono text-[10px] text-emerald-600 dark:text-emerald-300 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {currentAsset.lat.toFixed(4)}°N, {currentAsset.lon.toFixed(4)}°E
                </span>
              )}
            </div>

            {/* Select Asset */}
            <div className="space-y-1.5">
              <label
                htmlFor="field-asset-select"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
              >
                1. Target Panchayat Asset
              </label>
              <select
                id="field-asset-select"
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className="w-full rounded-xl px-3 py-2.5 text-xs font-semibold bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              >
                {assets.map((a) => (
                  <option key={a.asset_id} value={a.asset_id}>
                    {a.asset_id} — {a.name} [{a.condition} • Risk {a.vulnerability_score.toFixed(1)}]
                  </option>
                ))}
              </select>
            </div>

            {/* Condition Selector */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                2. Observed Ground Condition
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['Good', 'Needs Repair', 'Critical'] as ConditionStatus[]).map((c) => {
                  const active = condition === c;
                  const activeStyle =
                    c === 'Good'
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-500/20'
                      : c === 'Needs Repair'
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20'
                        : 'bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-500/20';

                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleConditionPick(c)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
                        active
                          ? activeStyle
                          : 'bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-800 hover:border-slate-500'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Repair Estimate + Inspector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="repair-est-input"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Updated Est. Cost (₹ Lakhs)
                </label>
                <input
                  id="repair-est-input"
                  type="number"
                  min={0.2}
                  max={80}
                  step={0.1}
                  value={repairCostLakh}
                  onChange={(e) => setRepairCostLakh(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs font-mono font-bold bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="inspector-input"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Inspecting Official
                </label>
                <input
                  id="inspector-input"
                  type="text"
                  value={inspectorName}
                  onChange={(e) => setInspectorName(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Field Notes */}
            <div className="space-y-1">
              <label
                htmlFor="inspection-notes"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
              >
                3. Field Verification Remarks
              </label>
              <textarea
                id="inspection-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            {/* Geo-Tagged Photo Upload + Instant Simulated Camera Stamp */}
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                4. Geo-Tagged Site Photo Evidence
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Upload Photo (JPG/PNG)</span>
                </button>

                <button
                  type="button"
                  onClick={handleSimulateGeoPhoto}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-300 border border-indigo-500/35 transition"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Auto-Stamp GPS Evidence</span>
                </button>
              </div>

              {photoPreview && (
                <div className="relative rounded-xl overflow-hidden border border-emerald-500/40">
                  <img
                    src={photoPreview}
                    alt="Geo-tagged field preview"
                    className="w-full h-40 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoPreview(null)}
                    className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-bold"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting || !currentAsset}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${submitting ? 'animate-spin' : ''}`} />
              <span>
                {submitting
                  ? 'Persisting to SQLite & Re-scoring ML Twin...'
                  : 'Sync Field Update to Live Digital Twin'}
              </span>
            </button>
          </form>
        </div>

        {/* Right Column: Instant Live Loop Telemetry & Audit Feed */}
        <div className="lg:col-span-6 space-y-5">
          {/* Live Loop Verification Receipt */}
          {lastSyncResult ? (
            <div className="p-5 rounded-3xl bg-emerald-500/10 border-2 border-emerald-500/50 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-500">
                  <CheckCircle2 className="w-4 h-4" />
                  Instant Field-to-Twin Sync Complete
                </span>
                <span className="text-[11px] font-mono text-slate-400">SQLite + RandomForest</span>
              </div>

              <div className="text-base font-bold text-slate-900 dark:text-white">
                {lastSyncResult.updatedAsset.asset_id} — {lastSyncResult.updatedAsset.name}
              </div>

              <div className="grid grid-cols-3 gap-3 p-3 rounded-2xl bg-white/80 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-center">
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Previous ML Risk</div>
                  <div className="text-xl font-mono font-black text-slate-400">
                    {lastSyncResult.beforeScore.toFixed(1)}
                  </div>
                </div>
                <div className="flex items-center justify-center">
                  <ArrowRight className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <div className="text-[10px] uppercase text-emerald-500 font-bold">
                    Recalculated Risk
                  </div>
                  <div className="text-xl font-mono font-black text-emerald-500">
                    {lastSyncResult.updatedAsset.vulnerability_score.toFixed(1)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  Map marker color, Village Health Index &amp; Priority Queue updated live.
                </span>
                <button
                  type="button"
                  onClick={() => onViewOnMap(lastSyncResult.updatedAsset)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                >
                  <span>Verify Pin on Twin Map</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-500">
                <ShieldCheck className="w-4 h-4" />
                Closed-Loop Digital Twin Architecture
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Zero-Reload SQLite Persistence + Real-Time ML Re-Scoring
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Submitting a field inspection updates SQLite immediately, re-runs the Scikit-Learn{' '}
                <code className="font-mono text-emerald-500">RandomForestRegressor</code> &amp;{' '}
                <code className="font-mono text-indigo-400">IsolationForest</code> pipeline, and
                dynamically updates 2D/3D MapLibre pins, Header KPIs, and GPDP Sanction Rankings.
              </p>
            </div>
          )}

          {/* Recent Field Sync Stream */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Live Panchayat Field Inspection Ledger ({recentInspections.length})
            </h3>

            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {recentInspections.map((ins) => (
                <div
                  key={ins.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {ins.asset_id} • {ins.observed_condition}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {ins.inspected_at.slice(0, 16)}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {ins.inspector_name}
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">{ins.notes}</p>
                  {ins.previous_score != null && ins.updated_score != null && (
                    <div className="text-[11px] font-mono text-amber-600 dark:text-amber-300">
                      ML Vulnerability Score: {ins.previous_score.toFixed(1)} &rarr;{' '}
                      {ins.updated_score.toFixed(1)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
