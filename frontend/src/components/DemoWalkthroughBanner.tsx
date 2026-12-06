import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import type { ActiveModule, GovernanceRole } from '../types';

interface DemoWalkthroughBannerProps {
  onClose: () => void;
  onSelectModule: (mod: ActiveModule) => void;
  onSelectRole: (role: GovernanceRole) => void;
  onFocusCriticalAsset: () => void;
}

const STEPS = [
  {
    step: 1,
    title: 'Spatial Digital Twin & Explainable AI',
    desc: 'Toggle Satellite / Dark Command basemaps, activate 3D Extruded Twin & Ward Vulnerability Heatmap, and click any pulsing Crimson pin (e.g., KK-THV-02 North OHT) to inspect its ML vulnerability breakdown.',
    cta: 'Inspect Top Critical Asset',
  },
  {
    step: 2,
    title: 'AI Anomaly & Stalled-Work Detector',
    desc: 'Review assets flagged by our Scikit-Learn RandomForest + IsolationForest pipeline for premature degradation, monsoon maintenance gaps, or cost-overrun risk.',
    cta: 'Open AI & Anomaly Engine',
  },
  {
    step: 3,
    title: 'Executive What-If Budget Simulator',
    desc: 'Switch to DRDA Project Director, slide the grant allocation (₹2L–₹50L), compare Max Risk Reduction vs Max Citizens Impacted, and export an official GPDP Action Plan.',
    cta: 'Launch Budget Simulator',
  },
  {
    step: 4,
    title: 'Live Field-to-Twin Mobile Sync',
    desc: 'Switch to Village Panchayat Secretary, submit a geo-tagged inspection marking a Critical asset as Good, and watch SQLite + ML scores + Map pins update instantaneously.',
    cta: 'Try Mobile Field Sync',
  },
];

export const DemoWalkthroughBanner: React.FC<DemoWalkthroughBannerProps> = ({
  onClose,
  onSelectModule,
  onSelectRole,
  onFocusCriticalAsset,
}) => {
  const [idx, setIdx] = useState(0);
  const current = STEPS[idx];

  const handleTrigger = () => {
    if (idx === 0) {
      onSelectModule('twin');
      onFocusCriticalAsset();
    } else if (idx === 1) {
      onSelectModule('ai-engine');
    } else if (idx === 2) {
      onSelectRole('DRDA Project Director');
      onSelectModule('simulator');
    } else if (idx === 3) {
      onSelectRole('Village Panchayat Secretary');
      onSelectModule('field-sync');
    }
  };

  return (
    <div className="no-print bg-gradient-to-r from-emerald-950/90 via-slate-900 to-indigo-950/90 border-b border-emerald-500/30 px-4 py-2 text-slate-100 flex flex-wrap items-center justify-between gap-3 z-20 shrink-0">
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-mono font-bold">
          <Sparkles className="w-3 h-3" />
          JUDGE TOUR {current.step}/4
        </span>
        <div className="text-xs">
          <span className="font-bold text-white mr-2">{current.title}:</span>
          <span className="text-slate-300">{current.desc}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleTrigger}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {current.cta}
        </button>

        <div className="flex items-center gap-1">
          {STEPS.map((s, i) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setIdx(i)}
              className={`w-6 h-6 rounded-md text-[11px] font-mono font-bold transition ${
                i === idx
                  ? 'bg-white text-slate-950'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {s.step}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setIdx((prev) => (prev + 1) % STEPS.length)}
            className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200"
            title="Next Step"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-white"
          title="Close Walkthrough"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
