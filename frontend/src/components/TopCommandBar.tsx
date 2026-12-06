import React from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Calculator,
  Compass,
  Cpu,
  HeartPulse,
  IndianRupee,
  Layers,
  MapPin,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  ActiveModule,
  AnalyticsSummary,
  GovernanceRole,
  PanchayatInfo,
} from '../types';

interface TopCommandBarProps {
  panchayats: PanchayatInfo[];
  selectedPanchayatId: string;
  onSelectPanchayat: (id: string) => void;
  role: GovernanceRole;
  onSelectRole: (role: GovernanceRole) => void;
  activeModule: ActiveModule;
  onSelectModule: (mod: ActiveModule) => void;
  summary: AnalyticsSummary | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  showWalkthrough: boolean;
  onToggleWalkthrough: () => void;
  onResetDemo: () => void;
  isSyncing: boolean;
}

const ROLES: GovernanceRole[] = [
  'DRDA Project Director',
  'Block Development Officer (BDO)',
  'Village Panchayat Secretary',
];

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  panchayats,
  selectedPanchayatId,
  onSelectPanchayat,
  role,
  onSelectRole,
  activeModule,
  onSelectModule,
  summary,
  darkMode,
  onToggleDarkMode,
  showWalkthrough,
  onToggleWalkthrough,
  onResetDemo,
  isSyncing,
}) => {
  const currentPanchayat = panchayats.find((p) => p.panchayat_id === selectedPanchayatId);

  const healthValue = summary?.village_health_index ?? 0;
  const healthColor =
    healthValue >= 60
      ? 'text-emerald-400'
      : healthValue >= 42
        ? 'text-amber-400'
        : 'text-rose-400';

  return (
    <header className="no-print border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md z-30 shrink-0">
      {/* Upper Governance Bar */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/70">
        {/* Brand & Civic Crest */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-700 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-white font-extrabold text-sm tracking-tight border border-emerald-300/30">
            KN
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                KaniNilam <span className="font-normal text-xs sm:text-sm text-emerald-600 dark:text-emerald-400">கனிநிலம்</span>
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                KKH-25 LIVE TWIN
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <span>DRDA Kanniyakumari • Rural Development &amp; Panchayat Raj, Govt. of Tamil Nadu</span>
              {currentPanchayat && (
                <span className="hidden xl:inline font-mono text-slate-400 dark:text-slate-500">
                  | {currentPanchayat.center_lat.toFixed(4)}°N, {currentPanchayat.center_lon.toFixed(4)}°E
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Controls: Panchayat Switcher + RBAC Role Switcher + Utilities */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Panchayat Selector */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-300/80 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden sm:inline">
              Panchayat:
            </span>
            <select
              aria-label="Select Pilot Panchayat"
              value={selectedPanchayatId}
              onChange={(e) => onSelectPanchayat(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
            >
              {panchayats.map((p) => (
                <option
                  key={p.panchayat_id}
                  value={p.panchayat_id}
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {p.name} ({p.block_name.replace(' Block', '')})
                </option>
              ))}
              <option
                value="all"
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                All Pilot Panchayats (District View)
              </option>
            </select>
          </div>

          {/* RBAC Role Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 border border-indigo-400/40 dark:border-indigo-500/40 rounded-lg px-2.5 py-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden md:inline">
              RBAC Role:
            </span>
            <select
              aria-label="Select Governance Role"
              value={role}
              onChange={(e) => onSelectRole(e.target.value as GovernanceRole)}
              className="bg-transparent text-xs font-semibold text-indigo-700 dark:text-indigo-300 focus:outline-none cursor-pointer"
            >
              {ROLES.map((r) => (
                <option
                  key={r}
                  value={r}
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Demo Walkthrough Pill */}
          <button
            type="button"
            onClick={onToggleWalkthrough}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition border ${
              showWalkthrough
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/50'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300/80 dark:border-slate-700/80 hover:border-amber-500/50'
            }`}
            title="Toggle Interactive Judge Demo Walkthrough"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Demo Walkthrough</span>
          </button>

          {/* Reset Demo State */}
          <button
            type="button"
            onClick={onResetDemo}
            disabled={isSyncing}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-300/80 dark:border-slate-700/80 transition"
            title="Reset Pilot Dataset to Baseline"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          </button>

          {/* Dark / Light Mode Toggle */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-300/80 dark:border-slate-700/80 transition"
            title={darkMode ? 'Switch to Light Civic Mode' : 'Switch to Dark Command Center'}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Lower Strip: Navigation Modules + Executive KPI Strip */}
      <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        {/* 4 Core Module Tabs */}
        <nav className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <button
            type="button"
            onClick={() => onSelectModule('twin')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              activeModule === 'twin'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>1. Spatial Digital Twin</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectModule('simulator')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              activeModule === 'simulator'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>2. What-If Budget Simulator</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectModule('ai-engine')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              activeModule === 'ai-engine'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>3. AI Vulnerability &amp; Anomalies</span>
            {(summary?.anomalies_detected_count ?? 0) > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-400 border border-amber-500/30">
                {summary?.anomalies_detected_count}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectModule('field-sync')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              activeModule === 'field-sync'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>4. Field-to-Twin Sync</span>
            {role === 'Village Panchayat Secretary' && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-ping" />
            )}
          </button>
        </nav>

        {/* Executive KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full xl:w-auto">
          {/* KPI 1: Mapped Assets */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800">
            <Layers className="w-4 h-4 text-cyan-500 shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                Mapped Assets
              </div>
              <div className="text-sm font-mono font-bold text-slate-900 dark:text-white leading-tight">
                {summary ? summary.mapped_assets : '—'}
                <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 ml-1">
                  ({summary?.flagged_for_sanction_count ?? 0} flagged)
                </span>
              </div>
            </div>
          </div>

          {/* KPI 2: Critical Alerts */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-rose-600 dark:text-rose-300/80 font-semibold">
                Critical Alerts
              </div>
              <div className="text-sm font-mono font-bold text-rose-600 dark:text-rose-400 leading-tight flex items-center gap-1.5">
                <span>{summary ? summary.critical_alerts : '—'}</span>
                <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                  • {summary?.anomalies_detected_count ?? 0} anomalies
                </span>
              </div>
            </div>
          </div>

          {/* KPI 3: Village Health Index */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800">
            <HeartPulse className="w-4 h-4 text-emerald-500 shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                Village Health Index
              </div>
              <div className={`text-sm font-mono font-bold leading-tight ${healthColor}`}>
                {summary ? `${summary.village_health_index.toFixed(1)}` : '—'}
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal"> / 100</span>
              </div>
            </div>
          </div>

          {/* KPI 4: Total Backlog */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
            <IndianRupee className="w-4 h-4 text-amber-500 shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-amber-700 dark:text-amber-300/80 font-semibold">
                Total Backlog
              </div>
              <div className="text-sm font-mono font-bold text-amber-600 dark:text-amber-400 leading-tight">
                ₹{summary ? summary.total_backlog_lakh.toFixed(1) : '—'} L
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
