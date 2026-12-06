import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from './api';
import type {
  ActiveModule,
  AnalyticsSummary,
  Asset,
  ConditionStatus,
  GovernanceRole,
  PanchayatInfo,
} from './types';
import { TopCommandBar } from './components/TopCommandBar';
import { DemoWalkthroughBanner } from './components/DemoWalkthroughBanner';
import { SpatialTwinMap } from './components/SpatialTwinMap';
import { AssetDetailDrawer } from './components/AssetDetailDrawer';
import { BudgetSimulator } from './components/BudgetSimulator';
import { AIAnomalyIntelligence } from './components/AIAnomalyIntelligence';
import { FieldSyncPanel } from './components/FieldSyncPanel';

export const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [panchayats, setPanchayats] = useState<PanchayatInfo[]>([]);
  const [selectedPanchayatId, setSelectedPanchayatId] = useState<string>('thovalai');
  const [role, setRole] = useState<GovernanceRole>('DRDA Project Director');
  const [activeModule, setActiveModule] = useState<ActiveModule>('twin');

  const [assets, setAssets] = useState<Asset[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [fieldSyncTargetId, setFieldSyncTargetId] = useState<string | null>(null);

  const [showWalkthrough, setShowWalkthrough] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  // Sync HTML dark class
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const showNotification = useCallback(
    (message: string, tone: 'success' | 'error' = 'success') => {
      setToast({ message, tone });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 4200);
    },
    []
  );

  const loadTwinState = useCallback(
    async (panchayatId: string, preserveAssetId?: string | null) => {
      setIsSyncing(true);
      try {
        const [assetsData, summaryData] = await Promise.all([
          api.getAssets(panchayatId),
          api.getAnalyticsSummary(panchayatId),
        ]);
        setAssets(assetsData);
        setSummary(summaryData);

        if (preserveAssetId) {
          const refreshed = assetsData.find((a) => a.asset_id === preserveAssetId) || null;
          setSelectedAsset(refreshed);
        }
      } catch (err) {
        console.error('Failed loading Digital Twin state:', err);
        showNotification('Backend sync warning — ensure FastAPI server is running on port 8000.', 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [showNotification]
  );

  // Initial load of Panchayats + Thovalai Pilot Twin
  useEffect(() => {
    api
      .getPanchayats()
      .then((list) => setPanchayats(list))
      .catch((err) => console.error('Panchayats fetch error:', err));
  }, []);

  useEffect(() => {
    setSelectedAsset(null);
    loadTwinState(selectedPanchayatId, null);
  }, [selectedPanchayatId, loadTwinState]);

  const handleToggleFlag = async (asset: Asset) => {
    const nextFlag = !asset.flagged_for_sanction;
    await api.flagForSanction(asset.asset_id, {
      flagged: nextFlag,
      actor_role: role,
      note: nextFlag
        ? `Flagged for priority GPDP/DRDA sanction by ${role}.`
        : `Sanction flag cleared by ${role}.`,
    });
    await loadTwinState(selectedPanchayatId, asset.asset_id);
    showNotification(
      nextFlag
        ? `${asset.asset_id} flagged for priority sanction (${role}).`
        : `${asset.asset_id} removed from priority sanction queue.`
    );
  };

  const handleBatchApproveSanctions = async (assetIds: string[]) => {
    setIsSyncing(true);
    try {
      await Promise.all(
        assetIds.map((id) =>
          api.flagForSanction(id, {
            flagged: true,
            actor_role: role,
            note: `Batch sanctioned via KaniNilam What-If Optimizer by ${role}.`,
          })
        )
      );
      await loadTwinState(selectedPanchayatId, selectedAsset?.asset_id);
      showNotification(
        `${assetIds.length} recommended works flagged & synced to Digital Twin!`
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSubmitFieldInspection = async (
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
  ) => {
    const beforeAsset = assets.find((a) => a.asset_id === assetId);
    const beforeScore = beforeAsset?.vulnerability_score ?? 0;

    const updatedAsset = await api.submitInspection(assetId, payload);
    await loadTwinState(selectedPanchayatId, assetId);
    showNotification(
      `Synced ${assetId}: ML Risk ${beforeScore.toFixed(1)} → ${updatedAsset.vulnerability_score.toFixed(1)}`
    );
    return { beforeScore, updatedAsset };
  };

  const handleResetDemo = async () => {
    setIsSyncing(true);
    try {
      await api.resetDemo();
      setSelectedAsset(null);
      await loadTwinState(selectedPanchayatId, null);
      showNotification('Pilot Panchayats restored to baseline hackathon dataset.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleJumpToAsset = (assetId: string) => {
    const found = assets.find((a) => a.asset_id === assetId);
    if (found) {
      setSelectedAsset(found);
      setActiveModule('twin');
    }
  };

  const currentPanchayat = panchayats.find((p) => p.panchayat_id === selectedPanchayatId);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Executive Header & KPI Strip */}
      <TopCommandBar
        panchayats={panchayats}
        selectedPanchayatId={selectedPanchayatId}
        onSelectPanchayat={(id) => setSelectedPanchayatId(id)}
        role={role}
        onSelectRole={(r) => setRole(r)}
        activeModule={activeModule}
        onSelectModule={(m) => setActiveModule(m)}
        summary={summary}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        showWalkthrough={showWalkthrough}
        onToggleWalkthrough={() => setShowWalkthrough((w) => !w)}
        onResetDemo={handleResetDemo}
        isSyncing={isSyncing}
      />

      {/* Interactive Hackathon Judge Walkthrough Banner */}
      {showWalkthrough && (
        <DemoWalkthroughBanner
          onClose={() => setShowWalkthrough(false)}
          onSelectModule={(m) => setActiveModule(m)}
          onSelectRole={(r) => setRole(r)}
          onFocusCriticalAsset={() => {
            if (assets.length > 0) setSelectedAsset(assets[0]);
          }}
        />
      )}

      {/* Active Workspace View */}
      <main className="relative flex-1 overflow-hidden flex flex-col">
        {activeModule === 'twin' && (
          <div className="relative flex-1 w-full h-full flex overflow-hidden">
            <SpatialTwinMap
              panchayat={currentPanchayat}
              selectedPanchayatId={selectedPanchayatId}
              assets={assets}
              wards={summary?.ward_summaries ?? []}
              selectedAsset={selectedAsset}
              onSelectAsset={(a) => setSelectedAsset(a)}
              darkMode={darkMode}
            />
            <AssetDetailDrawer
              asset={selectedAsset}
              role={role}
              onClose={() => setSelectedAsset(null)}
              onToggleFlag={handleToggleFlag}
              onOpenFieldSync={(asset) => {
                setFieldSyncTargetId(asset.asset_id);
                setActiveModule('field-sync');
              }}
            />
          </div>
        )}

        {activeModule === 'simulator' && (
          <BudgetSimulator
            selectedPanchayatId={selectedPanchayatId}
            role={role}
            onBatchApproveSanctions={handleBatchApproveSanctions}
            onJumpToAsset={handleJumpToAsset}
          />
        )}

        {activeModule === 'ai-engine' && (
          <AIAnomalyIntelligence
            summary={summary}
            onSelectPanchayat={(pid) => {
              setSelectedPanchayatId(pid);
              setActiveModule('twin');
            }}
            onJumpToAsset={handleJumpToAsset}
          />
        )}

        {activeModule === 'field-sync' && (
          <FieldSyncPanel
            assets={assets}
            initialAssetId={fieldSyncTargetId}
            role={role}
            recentInspections={summary?.recent_inspections ?? []}
            onSubmitInspection={handleSubmitFieldInspection}
            onViewOnMap={(updated) => {
              setSelectedAsset(updated);
              setActiveModule('twin');
            }}
          />
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            className={`no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl shadow-2xl border text-xs font-bold backdrop-blur-md transition ${
              toast.tone === 'error'
                ? 'bg-rose-950/95 text-rose-200 border-rose-500/50'
                : 'bg-slate-900/95 text-emerald-300 border-emerald-500/50'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}
      </main>
    </div>
  );
};
export default App;
