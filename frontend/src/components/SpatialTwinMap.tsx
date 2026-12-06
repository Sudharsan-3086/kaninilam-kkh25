import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  AlertTriangle,
  Box,
  Building2,
  Droplets,
  Flame,
  GraduationCap,
  Layers,
  Lightbulb,
  LocateFixed,
  Map as MapIcon,
  Route,
  Satellite,
  Search,
  Sparkles,
  Star,
  Waves,
} from 'lucide-react';
import type {
  Asset,
  AssetCategory,
  BasemapStyle,
  PanchayatInfo,
  WardBoundary,
} from '../types';

interface SpatialTwinMapProps {
  panchayat: PanchayatInfo | undefined;
  selectedPanchayatId: string;
  assets: Asset[];
  wards: WardBoundary[];
  selectedAsset: Asset | null;
  onSelectAsset: (asset: Asset | null) => void;
  darkMode: boolean;
}

const ALL_CATEGORIES: {
  id: AssetCategory;
  label: string;
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'Roads', label: 'Roads & Culverts', short: 'RD', icon: Route },
  { id: 'OHT/Water', label: 'OHT & Water Supply', short: 'WT', icon: Droplets },
  { id: 'Anganwadis', label: 'Anganwadi Centres', short: 'AW', icon: GraduationCap },
  { id: 'Drainage', label: 'Drainage & Temple Tanks', short: 'DR', icon: Waves },
  { id: 'Public Buildings', label: 'Schools & Civic Bldgs', short: 'PB', icon: Building2 },
  { id: 'Streetlights', label: 'Solar Streetlights', short: 'SL', icon: Lightbulb },
];

function createOctagonPolygon(lon: number, lat: number, radiusDeg = 0.00032): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    ring.push([lon + radiusDeg * Math.cos(angle), lat + radiusDeg * 0.98 * Math.sin(angle)]);
  }
  ring.push(ring[0]);
  return ring;
}

function getSeverityHex(condition: string): string {
  if (condition === 'Critical') return '#f43f5e';
  if (condition === 'Needs Repair') return '#f59e0b';
  return '#10b981';
}

export const SpatialTwinMap: React.FC<SpatialTwinMapProps> = ({
  panchayat,
  selectedPanchayatId,
  assets,
  wards,
  selectedAsset,
  onSelectAsset,
  darkMode,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const wardMarkersRef = useRef<maplibregl.Marker[]>([]);
  const mapLoadedRef = useRef(false);

  const [basemap, setBasemap] = useState<BasemapStyle>('dark');
  const [is3D, setIs3D] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [enabledCategories, setEnabledCategories] = useState<Record<AssetCategory, boolean>>({
    Roads: true,
    'OHT/Water': true,
    Anganwadis: true,
    Drainage: true,
    'Public Buildings': true,
    Streetlights: true,
  });
  const [wardFilter, setWardFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showLayerHud, setShowLayerHud] = useState<boolean>(true);

  // Sync default basemap gently when light/dark theme toggles if user hasn't picked satellite
  useEffect(() => {
    setBasemap((prev) => {
      if (prev === 'satellite') return prev;
      return darkMode ? 'dark' : 'street';
    });
  }, [darkMode]);

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      if (!enabledCategories[a.category]) return false;
      if (wardFilter !== 'All' && a.ward !== wardFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          a.asset_id.toLowerCase().includes(q) ||
          a.scheme.toLowerCase().includes(q) ||
          a.ward.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [assets, enabledCategories, wardFilter, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of ALL_CATEGORIES) counts[c.id] = 0;
    for (const a of assets) {
      counts[a.category] = (counts[a.category] || 0) + 1;
    }
    return counts;
  }, [assets]);

  // Build GeoJSON payloads
  const wardGeoJson = useMemo(() => {
    return {
      type: 'FeatureCollection' as const,
      features: wards.map((w) => ({
        type: 'Feature' as const,
        properties: {
          ward: w.ward,
          habitation: w.habitation_name,
          avg_vulnerability: w.avg_vulnerability,
          critical_assets: w.critical_assets,
          backlog_lakh: w.backlog_lakh,
          fillColor:
            w.avg_vulnerability >= 65
              ? '#f43f5e'
              : w.avg_vulnerability >= 45
                ? '#f59e0b'
                : '#10b981',
        },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [w.polygon],
        },
      })),
    };
  }, [wards]);

  const corridorsGeoJson = useMemo(() => {
    return {
      type: 'FeatureCollection' as const,
      features: filteredAssets
        .filter((a) => Array.isArray(a.path_coords) && a.path_coords.length >= 2)
        .map((a) => ({
          type: 'Feature' as const,
          properties: {
            asset_id: a.asset_id,
            name: a.name,
            color: getSeverityHex(a.condition),
            isCritical: a.condition === 'Critical' ? 1 : 0,
          },
          geometry: {
            type: 'LineString' as const,
            coordinates: a.path_coords as [number, number][],
          },
        })),
    };
  }, [filteredAssets]);

  const assetPointsAndExtrusionsGeoJson = useMemo(() => {
    return {
      points: {
        type: 'FeatureCollection' as const,
        features: filteredAssets.map((a) => ({
          type: 'Feature' as const,
          properties: {
            asset_id: a.asset_id,
            vulnerability: a.vulnerability_score,
            weight: Math.max(0.15, a.vulnerability_score / 100),
          },
          geometry: {
            type: 'Point' as const,
            coordinates: [a.lon, a.lat],
          },
        })),
      },
      extrusions: {
        type: 'FeatureCollection' as const,
        features: filteredAssets.map((a) => ({
          type: 'Feature' as const,
          properties: {
            asset_id: a.asset_id,
            height: Math.max(25, Math.round(a.vulnerability_score * 3.1)),
            color: getSeverityHex(a.condition),
          },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [createOctagonPolygon(a.lon, a.lat)],
          },
        })),
      },
    };
  }, [filteredAssets]);

  // Initialize MapLibre GL JS once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = panchayat
      ? [panchayat.center_lon, panchayat.center_lat]
      : [77.506, 8.229];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      center: initialCenter,
      zoom: 14.8,
      pitch: 52,
      bearing: -12,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          'basemap-dark': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 16,
          },
          'basemap-dark-labels': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 16,
          },
          'basemap-satellite': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 18,
          },
          'basemap-satellite-labels': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 18,
          },
          'basemap-street': {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 19,
          },
          'wards-source': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'corridors-source': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'heat-points-source': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          'extrusions-source': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
        },
        layers: [
          {
            id: 'layer-dark',
            type: 'raster',
            source: 'basemap-dark',
            layout: { visibility: 'visible' },
            paint: {
              'raster-brightness-max': 0.72,
              'raster-contrast': 0.28,
            },
          },
          {
            id: 'layer-dark-labels',
            type: 'raster',
            source: 'basemap-dark-labels',
            layout: { visibility: 'visible' },
          },
          {
            id: 'layer-satellite',
            type: 'raster',
            source: 'basemap-satellite',
            layout: { visibility: 'none' },
          },
          {
            id: 'layer-satellite-labels',
            type: 'raster',
            source: 'basemap-satellite-labels',
            layout: { visibility: 'none' },
            paint: {
              'raster-opacity': 0.85,
            },
          },
          {
            id: 'layer-street',
            type: 'raster',
            source: 'basemap-street',
            layout: { visibility: 'none' },
          },
          {
            id: 'wards-fill',
            type: 'fill',
            source: 'wards-source',
            paint: {
              'fill-color': ['get', 'fillColor'],
              'fill-opacity': 0.16,
            },
          },
          {
            id: 'wards-outline',
            type: 'line',
            source: 'wards-source',
            paint: {
              'line-color': ['get', 'fillColor'],
              'line-width': 1.8,
              'line-dasharray': [3, 2],
              'line-opacity': 0.75,
            },
          },
          {
            id: 'vulnerability-heatmap',
            type: 'heatmap',
            source: 'heat-points-source',
            paint: {
              'heatmap-weight': ['get', 'weight'],
              'heatmap-intensity': 1.25,
              'heatmap-radius': 46,
              'heatmap-opacity': 0.48,
              'heatmap-color': [
                'interpolate',
                ['linear'],
                ['heatmap-density'],
                0,
                'rgba(16, 185, 129, 0)',
                0.25,
                'rgba(16, 185, 129, 0.35)',
                0.55,
                'rgba(245, 158, 11, 0.55)',
                0.85,
                'rgba(244, 63, 94, 0.78)',
                1,
                'rgba(225, 29, 72, 0.92)',
              ],
            },
          },
          {
            id: 'corridors-glow',
            type: 'line',
            source: 'corridors-source',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': ['get', 'color'],
              'line-width': 11,
              'line-opacity': 0.28,
              'line-blur': 4,
            },
          },
          {
            id: 'corridors-core',
            type: 'line',
            source: 'corridors-source',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': ['get', 'color'],
              'line-width': 4,
              'line-opacity': 0.95,
            },
          },
          {
            id: 'asset-3d-extrusions',
            type: 'fill-extrusion',
            source: 'extrusions-source',
            paint: {
              'fill-extrusion-color': ['get', 'color'],
              'fill-extrusion-height': ['get', 'height'],
              'fill-extrusion-base': 0,
              'fill-extrusion-opacity': 0.68,
            },
          },
        ],
      },
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

    map.on('load', () => {
      mapLoadedRef.current = true;
      (map.getSource('wards-source') as maplibregl.GeoJSONSource | undefined)?.setData(wardGeoJson);
      (map.getSource('corridors-source') as maplibregl.GeoJSONSource | undefined)?.setData(
        corridorsGeoJson
      );
      (map.getSource('heat-points-source') as maplibregl.GeoJSONSource | undefined)?.setData(
        assetPointsAndExtrusionsGeoJson.points
      );
      (map.getSource('extrusions-source') as maplibregl.GeoJSONSource | undefined)?.setData(
        assetPointsAndExtrusionsGeoJson.extrusions
      );
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      wardMarkersRef.current.forEach((m) => m.remove());
      map.remove();
      mapRef.current = null;
      mapLoadedRef.current = false;
    };
  }, []);

  // Update Basemap visibility cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    const darkVis = basemap === 'dark' ? 'visible' : 'none';
    const satVis = basemap === 'satellite' ? 'visible' : 'none';
    map.setLayoutProperty('layer-dark', 'visibility', darkVis);
    map.setLayoutProperty('layer-dark-labels', 'visibility', darkVis);
    map.setLayoutProperty('layer-satellite', 'visibility', satVis);
    map.setLayoutProperty('layer-satellite-labels', 'visibility', satVis);
    map.setLayoutProperty('layer-street', 'visibility', basemap === 'street' ? 'visible' : 'none');
  }, [basemap]);

  // Update 2D / 3D Twin Extrusion pitch & layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      pitch: is3D ? 52 : 0,
      bearing: is3D ? -12 : 0,
      duration: 650,
    });
    if (mapLoadedRef.current) {
      map.setLayoutProperty(
        'asset-3d-extrusions',
        'visibility',
        is3D ? 'visible' : 'none'
      );
    }
  }, [is3D]);

  // Update Heatmap & Ward boundary visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    const vis = showHeatmap ? 'visible' : 'none';
    map.setLayoutProperty('wards-fill', 'visibility', vis);
    map.setLayoutProperty('wards-outline', 'visibility', vis);
    map.setLayoutProperty('vulnerability-heatmap', 'visibility', vis);
  }, [showHeatmap]);

  // Push GeoJSON updates whenever assets/wards change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    (map.getSource('wards-source') as maplibregl.GeoJSONSource | undefined)?.setData(wardGeoJson);
    (map.getSource('corridors-source') as maplibregl.GeoJSONSource | undefined)?.setData(
      corridorsGeoJson
    );
    (map.getSource('heat-points-source') as maplibregl.GeoJSONSource | undefined)?.setData(
      assetPointsAndExtrusionsGeoJson.points
    );
    (map.getSource('extrusions-source') as maplibregl.GeoJSONSource | undefined)?.setData(
      assetPointsAndExtrusionsGeoJson.extrusions
    );
  }, [wardGeoJson, corridorsGeoJson, assetPointsAndExtrusionsGeoJson]);

  // Fly camera when Panchayat changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedPanchayatId === 'all') {
      map.flyTo({
        center: [77.492, 8.182],
        zoom: 11.7,
        pitch: is3D ? 42 : 0,
        duration: 1100,
      });
    } else if (panchayat) {
      map.flyTo({
        center: [panchayat.center_lon, panchayat.center_lat],
        zoom: panchayat.default_zoom,
        pitch: is3D ? 52 : 0,
        duration: 1100,
      });
    }
    setWardFilter('All');
  }, [selectedPanchayatId, panchayat]);

  // Fly camera to selected asset when clicked from drawer/list
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedAsset) return;
    map.flyTo({
      center: [selectedAsset.lon, selectedAsset.lat],
      zoom: Math.max(map.getZoom(), 15.8),
      pitch: is3D ? 56 : 0,
      duration: 750,
    });
  }, [selectedAsset?.asset_id]);

  // Render Ward vulnerability floating labels when Heatmap is ON
  useEffect(() => {
    wardMarkersRef.current.forEach((m) => m.remove());
    wardMarkersRef.current = [];
    const map = mapRef.current;
    if (!map || !showHeatmap || selectedPanchayatId === 'all') return;

    wards.forEach((w) => {
      const el = document.createElement('div');
      const tone =
        w.avg_vulnerability >= 65
          ? 'border-rose-500/60 text-rose-200 bg-rose-950/80'
          : w.avg_vulnerability >= 45
            ? 'border-amber-500/60 text-amber-200 bg-amber-950/80'
            : 'border-emerald-500/60 text-emerald-200 bg-emerald-950/80';
      el.className = `pointer-events-none px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold backdrop-blur-sm shadow ${tone}`;
      el.textContent = `${w.ward} • Risk ${w.avg_vulnerability}`;
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(w.center)
        .addTo(map);
      wardMarkersRef.current.push(marker);
    });
  }, [wards, showHeatmap, selectedPanchayatId]);

  // Render interactive pulsing DOM asset markers
  useEffect(() => {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    const map = mapRef.current;
    if (!map) return;

    filteredAssets.forEach((asset) => {
      const isSelected = selectedAsset?.asset_id === asset.asset_id;
      const wrapper = document.createElement('button');
      wrapper.type = 'button';
      wrapper.setAttribute('aria-label', `${asset.name} (${asset.vulnerability_score})`);

      const pulseClass =
        asset.condition === 'Critical'
          ? 'marker-pulse-critical'
          : asset.condition === 'Needs Repair'
            ? 'marker-pulse-warning'
            : '';

      const bgColor =
        asset.condition === 'Critical'
          ? 'bg-rose-600 border-rose-200'
          : asset.condition === 'Needs Repair'
            ? 'bg-amber-500 border-amber-100'
            : 'bg-emerald-500 border-emerald-100';

      const ringSelect = isSelected ? 'ring-4 ring-white scale-125 z-30' : 'hover:scale-110 z-10';

      wrapper.className = `relative flex items-center justify-center w-8 h-8 rounded-full border-2 text-white font-mono text-[10px] font-extrabold shadow-lg transition-transform cursor-pointer ${bgColor} ${pulseClass} ${ringSelect}`;
      wrapper.innerHTML = `<span>${Math.round(asset.vulnerability_score)}</span>`;

      if (asset.flagged_for_sanction) {
        const badge = document.createElement('span');
        badge.className =
          'absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-amber-300 text-slate-950 text-[8px] font-black flex items-center justify-center border border-slate-900';
        badge.textContent = '★';
        wrapper.appendChild(badge);
      } else if (asset.is_anomaly) {
        const badge = document.createElement('span');
        badge.className =
          'absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-violet-500 text-white text-[9px] font-black flex items-center justify-center border border-white';
        badge.textContent = '!';
        wrapper.appendChild(badge);
      }

      wrapper.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectAsset(asset);
      });

      const marker = new maplibregl.Marker({ element: wrapper, anchor: 'center' })
        .setLngLat([asset.lon, asset.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [filteredAssets, selectedAsset?.asset_id]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedPanchayatId === 'all') {
      map.flyTo({ center: [77.492, 8.182], zoom: 11.7, pitch: is3D ? 42 : 0, duration: 800 });
    } else if (panchayat) {
      map.flyTo({
        center: [panchayat.center_lon, panchayat.center_lat],
        zoom: panchayat.default_zoom,
        pitch: is3D ? 52 : 0,
        bearing: is3D ? -12 : 0,
        duration: 800,
      });
    }
  };

  const toggleCategory = (cat: AssetCategory) => {
    setEnabledCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  return (
    <div className="relative flex-1 w-full h-full overflow-hidden flex">
      {/* Left Command Priority Rail (Desktop) */}
      <aside className="hidden lg:flex flex-col w-80 xl:w-88 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md z-10">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
              AI Vulnerability Queue ({filteredAssets.length})
            </span>
            <select
              aria-label="Filter by Ward"
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              className="text-[11px] font-semibold bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md px-2 py-1 text-slate-800 dark:text-slate-200"
            >
              <option value="All">All Wards (1–6)</option>
              {['Ward 1', 'Ward 2', 'Ward 3', 'Ward 4', 'Ward 5', 'Ward 6'].map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search road, OHT, scheme, ID..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Ranked Asset List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800/70">
          {filteredAssets.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No infrastructure assets match the active layer/search filters.
            </div>
          ) : (
            filteredAssets.map((asset) => {
              const isSelected = selectedAsset?.asset_id === asset.asset_id;
              const scoreBadge =
                asset.condition === 'Critical'
                  ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                  : asset.condition === 'Needs Repair'
                    ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30';

              return (
                <button
                  key={asset.asset_id}
                  type="button"
                  onClick={() => onSelectAsset(asset)}
                  className={`w-full text-left p-3 transition hover:bg-slate-100/80 dark:hover:bg-slate-900/80 ${
                    isSelected
                      ? 'bg-emerald-500/10 dark:bg-emerald-500/10 border-l-2 border-l-emerald-500'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        <span>{asset.asset_id}</span>
                        <span>•</span>
                        <span>{asset.ward}</span>
                        {asset.flagged_for_sanction && (
                          <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold">
                            <Star className="w-2.5 h-2.5 fill-amber-400" />
                            GPDP
                          </span>
                        )}
                        {asset.is_anomaly && (
                          <span className="inline-flex items-center gap-0.5 text-violet-400 font-bold">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            ANOMALY
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                        {asset.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{asset.category}</span>
                        <span>•</span>
                        <span>₹{asset.estimated_repair_lakh.toFixed(1)}L</span>
                        <span>•</span>
                        <span>{asset.population_served.toLocaleString()} pop</span>
                      </div>
                    </div>

                    <div
                      className={`shrink-0 px-2 py-1 rounded-lg border font-mono text-xs font-extrabold ${scoreBadge}`}
                    >
                      {asset.vulnerability_score.toFixed(1)}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Full-Bleed MapLibre 2D/3D Canvas */}
      <div className="relative flex-1 h-full">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Top-Left Floating Basemap + 3D + Recenter Controls */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 z-10">
          {/* Basemap Switcher */}
          <div className="flex items-center bg-slate-950/90 backdrop-blur-md p-1 rounded-xl border border-slate-700/80 shadow-xl text-xs">
            <button
              type="button"
              onClick={() => setBasemap('dark')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold transition ${
                basemap === 'dark'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Dark Command</span>
            </button>
            <button
              type="button"
              onClick={() => setBasemap('satellite')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold transition ${
                basemap === 'satellite'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Satellite className="w-3.5 h-3.5" />
              <span>Satellite HD</span>
            </button>
            <button
              type="button"
              onClick={() => setBasemap('street')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold transition ${
                basemap === 'street'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Route className="w-3.5 h-3.5" />
              <span>Street OSM</span>
            </button>
          </div>

          {/* 3D Extruded Twin Toggle */}
          <button
            type="button"
            onClick={() => setIs3D((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shadow-xl backdrop-blur-md transition ${
              is3D
                ? 'bg-indigo-600/95 text-white border-indigo-400/60'
                : 'bg-slate-950/90 text-slate-300 border-slate-700/80 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{is3D ? '3D Risk Extrusion ON' : '2D Planimetric'}</span>
          </button>

          {/* Ward Vulnerability Heatmap Toggle */}
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shadow-xl backdrop-blur-md transition ${
              showHeatmap
                ? 'bg-rose-600/90 text-white border-rose-400/60'
                : 'bg-slate-950/90 text-slate-300 border-slate-700/80 hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Ward Vulnerability Heatmap</span>
          </button>

          {/* Recenter Camera */}
          <button
            type="button"
            onClick={handleRecenter}
            className="p-2 rounded-xl bg-slate-950/90 text-slate-200 hover:text-white border border-slate-700/80 shadow-xl backdrop-blur-md transition"
            title="Recenter Village Camera"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom-Left Floating Layer Controls & Severity Legend */}
        <div className="absolute bottom-4 left-3 z-10 max-w-sm">
          <div className="bg-slate-950/92 backdrop-blur-md border border-slate-800 rounded-2xl p-3 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between gap-4 mb-2">
              <button
                type="button"
                onClick={() => setShowLayerHud((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200"
              >
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                <span>Asset Layer Controls</span>
              </button>
              <span className="text-[10px] font-mono text-slate-400">
                {showLayerHud ? 'Click to toggle' : 'Collapsed'}
              </span>
            </div>

            {showLayerHud && (
              <>
                <div className="grid grid-cols-2 gap-1.5 mb-2.5">
                  {ALL_CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const active = enabledCategories[cat.id];
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleCategory(cat.id)}
                        className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                          active
                            ? 'bg-slate-800/95 text-white border-emerald-500/40'
                            : 'bg-slate-900/50 text-slate-500 border-slate-800 line-through'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              active ? 'text-emerald-400' : 'text-slate-600'
                            }`}
                          />
                          <span className="truncate">{cat.id}</span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {categoryCounts[cat.id] ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Severity Legend */}
                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                    Critical (&ge;70)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    Needs Repair (40–69)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    Good (&lt;40)
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    ★ Sanction Flag
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
