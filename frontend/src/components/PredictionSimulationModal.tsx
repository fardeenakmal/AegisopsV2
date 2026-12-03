import React, { useState, useEffect } from 'react';
import {
  X,
  Waves,
  Flame,
  Wind,
  Activity,
  Building,
  Play,
  CloudRain,
  Trash2,
  Biohazard,
  Train,
  Mountain,
  Sliders,
  Bookmark
} from 'lucide-react';
import { simulatePrediction, clearSimulationDrill, fetchLiveWeather } from '../services/api';

interface PredictionSimulationModalProps {
  onClose: () => void;
  onSimulationCompleted: () => void;
}

const ZONE_COORDINATES: Record<string, { name: string; lat: number; lon: number }> = {
  'zone-ndma-in': { name: 'All India (National Grid)', lat: 22.0, lon: 78.9629 },
  'zone-mh-mum': { name: 'Mumbai Metro (BMC)', lat: 19.076, lon: 72.8777 },
  'zone-dl-ncr': { name: 'Delhi NCR (DDMA)', lat: 28.6139, lon: 77.209 },
  'zone-ka-blr': { name: 'Bengaluru Urban (BBMP)', lat: 12.9716, lon: 77.5946 },
  'zone-tn-chn': { name: 'Chennai Metro (GCC)', lat: 13.0827, lon: 80.2707 },
  'zone-od-bbs': { name: 'Odisha Coastal (OSDMA)', lat: 20.2961, lon: 85.8245 },
  'zone-wb-kol': { name: 'Kolkata (KMC)', lat: 22.5726, lon: 88.3639 }
};

interface DisasterPreset {
  id: string;
  name: string;
  riskType: string;
  zoneId: string;
  badge: string;
  description: string;
  windSpeedKmh?: number;
  precipitationMmHr?: number;
  riverGaugeSurgePercent?: number;
  earthquakeMagnitude?: number;
  hypocenterDepthKm?: number;
  estimatedCasualties: number;
  estimatedTrapped: number;
}

const PRESETS: DisasterPreset[] = [
  {
    id: 'mumbai-flood',
    name: 'Mithi River Cloudburst & Flash Inundation',
    riskType: 'FLOOD',
    zoneId: 'zone-mh-mum',
    badge: 'Flood',
    description: '140 mm/hr cloudburst causing Mithi River to breach embankments across Kurla, Sion, and Milan subway.',
    riverGaugeSurgePercent: 95,
    precipitationMmHr: 140,
    estimatedCasualties: 6,
    estimatedTrapped: 18
  },
  {
    id: 'tauktae-cyclone',
    name: 'Cyclone Coastal Landfall',
    riskType: 'CYCLONE',
    zoneId: 'zone-mh-mum',
    badge: 'Cyclone',
    description: '185 km/h sustained gales and 4m tidal storm surge with power line outages and coastal flooding.',
    windSpeedKmh: 185,
    precipitationMmHr: 90,
    estimatedCasualties: 8,
    estimatedTrapped: 12
  },
  {
    id: 'delhi-earthquake',
    name: 'M6.8 Delhi Ridge Earthquake',
    riskType: 'EARTHQUAKE',
    zoneId: 'zone-dl-ncr',
    badge: 'Seismic',
    description: 'Shallow 10 km hypocenter earthquake along the Delhi-Haridwar ridge with structural collapses.',
    earthquakeMagnitude: 6.8,
    hypocenterDepthKm: 10,
    estimatedCasualties: 24,
    estimatedTrapped: 45
  },
  {
    id: 'chembur-gas',
    name: 'Chembur Ammonia Gas Leak',
    riskType: 'GAS_LEAK',
    zoneId: 'zone-mh-mum',
    badge: 'Hazmat',
    description: 'Pressurized storage tank rupture releasing anhydrous ammonia plume near residential sectors.',
    windSpeedKmh: 28,
    estimatedCasualties: 15,
    estimatedTrapped: 30
  },
  {
    id: 'blr-collapse',
    name: 'Bengaluru Silk Board Girder Collapse',
    riskType: 'STRUCTURAL_COLLAPSE',
    zoneId: 'zone-ka-blr',
    badge: 'Structural',
    description: 'Pre-cast concrete segment failure during rush hour with trapped vehicles.',
    estimatedCasualties: 12,
    estimatedTrapped: 20
  },
  {
    id: 'odisha-super-cyclone',
    name: 'Odisha Coastal Super Cyclone',
    riskType: 'CYCLONE',
    zoneId: 'zone-od-bbs',
    badge: 'Coastal',
    description: '220 km/h wind gusts and 5.5m seawater inundation across Jagatsinghpur and Kendrapara.',
    windSpeedKmh: 220,
    precipitationMmHr: 160,
    estimatedCasualties: 14,
    estimatedTrapped: 35
  }
];

export const PredictionSimulationModal: React.FC<PredictionSimulationModalProps> = ({
  onClose,
  onSimulationCompleted
}) => {
  const [activeTab, setActiveTab] = useState<'custom' | 'presets'>('presets');
  const [selectedZone, setSelectedZone] = useState<string>('zone-mh-mum');
  const [riskType, setRiskType] = useState<string>('FLOOD');
  const [gaugeSurge, setGaugeSurge] = useState(85);
  const [windSpeed, setWindSpeed] = useState(120);
  const [precipRate, setPrecipRate] = useState(90);
  const [earthquakeMag, setEarthquakeMag] = useState(6.5);
  const [hypoDepth, setHypoDepth] = useState(12);
  const [estimatedCasualties, setEstimatedCasualties] = useState(5);
  const [estimatedTrapped, setEstimatedTrapped] = useState(12);
  const [scenarioName, setScenarioName] = useState('');
  const [injectIncidents, setInjectIncidents] = useState(true);

  const [liveWeather, setLiveWeather] = useState<any>(null);
  const [simulating, setSimulating] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [simulationResult, setSimulationResult] = useState<any>(null);
  const [simNotice, setSimNotice] = useState<string | null>(null);
  const [simError, setSimError] = useState<string | null>(null);

  useEffect(() => {
    const coords = ZONE_COORDINATES[selectedZone] || ZONE_COORDINATES['zone-mh-mum'];
    fetchLiveWeather(coords.lat, coords.lon)
      .then((data) => setLiveWeather(data))
      .catch(() => {});
  }, [selectedZone]);

  const handleApplyPreset = (preset: DisasterPreset) => {
    setSelectedZone(preset.zoneId);
    setRiskType(preset.riskType);
    setScenarioName(preset.name);
    if (preset.windSpeedKmh) setWindSpeed(preset.windSpeedKmh);
    if (preset.precipitationMmHr) setPrecipRate(preset.precipitationMmHr);
    if (preset.riverGaugeSurgePercent) setGaugeSurge(preset.riverGaugeSurgePercent);
    if (preset.earthquakeMagnitude) setEarthquakeMag(preset.earthquakeMagnitude);
    if (preset.hypocenterDepthKm) setHypoDepth(preset.hypocenterDepthKm);
    setEstimatedCasualties(preset.estimatedCasualties);
    setEstimatedTrapped(preset.estimatedTrapped);
  };

  const handleRunSimulation = async () => {
    setSimulating(true);
    setSimError(null);
    setSimNotice(null);
    try {
      const coords = ZONE_COORDINATES[selectedZone] || ZONE_COORDINATES['zone-mh-mum'];
      const res = await simulatePrediction({
        zoneId: selectedZone,
        riskType,
        scenarioName: scenarioName || undefined,
        windSpeedKmh: ['CYCLONE', 'FIRE'].includes(riskType) ? windSpeed : undefined,
        precipitationMmHr: ['FLOOD', 'CYCLONE', 'LANDSLIDE'].includes(riskType) ? precipRate : undefined,
        riverGaugeSurgePercent: riskType === 'FLOOD' ? gaugeSurge : undefined,
        earthquakeMagnitude: riskType === 'EARTHQUAKE' ? earthquakeMag : undefined,
        hypocenterDepthKm: riskType === 'EARTHQUAKE' ? hypoDepth : undefined,
        estimatedCasualties,
        estimatedTrapped,
        injectIncidents,
        latitude: coords.lat,
        longitude: coords.lon
      });
      setSimulationResult(res);
      onSimulationCompleted();
    } catch (e: any) {
      setSimError(e.message || 'Simulation execution failed');
    } finally {
      setSimulating(false);
    }
  };

  const handleClearSimulation = async () => {
    setClearing(true);
    setSimError(null);
    try {
      const res = await clearSimulationDrill();
      setSimNotice(res.message || 'Drill data cleared.');
      setSimulationResult(null);
      onSimulationCompleted();
    } catch (e: any) {
      setSimError(e.message || 'Failed to clear drill data');
    } finally {
      setClearing(false);
    }
  };

  const hazardClasses = [
    { type: 'FLOOD', label: 'Flash Flood', icon: <Waves size={14} /> },
    { type: 'CYCLONE', label: 'Cyclone', icon: <Wind size={14} /> },
    { type: 'EARTHQUAKE', label: 'Earthquake', icon: <Activity size={14} /> },
    { type: 'STRUCTURAL_COLLAPSE', label: 'Collapse', icon: <Building size={14} /> },
    { type: 'GAS_LEAK', label: 'Gas Leak', icon: <Biohazard size={14} /> },
    { type: 'FIRE', label: 'Fire', icon: <Flame size={14} /> },
    { type: 'ROAD_ACCIDENT', label: 'Transit Crash', icon: <Train size={14} /> },
    { type: 'LANDSLIDE', label: 'Landslide', icon: <Mountain size={14} /> }
  ];

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 720 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sliders size={17} color="var(--tiranga-saffron)" />
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Disaster Simulation Drill
              </h3>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Inject test disaster scenarios to verify dispatch readiness
              </div>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Subheader Tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 16px',
            gap: 8,
            flexWrap: 'wrap',
            background: 'var(--bg-subtle)',
            borderBottom: '1px solid var(--border-subtle)',
            flexShrink: 0
          }}
        >
          <div className="segmented-control" style={{ flex: '1 1 auto', minWidth: 220, maxWidth: 340 }}>
            <button
              onClick={() => setActiveTab('presets')}
              className={`segmented-btn ${activeTab === 'presets' ? 'active' : ''}`}
              style={{ flex: 1 }}
            >
              <Bookmark size={12} /> Presets ({PRESETS.length})
            </button>
            <button
              onClick={() => setActiveTab('custom')}
              className={`segmented-btn ${activeTab === 'custom' ? 'active' : ''}`}
              style={{ flex: 1 }}
            >
              <Sliders size={12} /> Custom
            </button>
          </div>

          <button
            onClick={handleClearSimulation}
            disabled={clearing}
            className="btn btn-secondary"
            style={{ fontSize: 11.5, color: 'var(--status-critical)' }}
          >
            <Trash2 size={12} />
            <span>{clearing ? 'Clearing...' : 'Reset Drill Data'}</span>
          </button>
        </div>

        {simNotice && (
          <div style={{ padding: '8px 16px', background: 'var(--status-success)', color: '#fff', fontSize: 12, fontWeight: 500, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{simNotice}</span>
            <button onClick={() => setSimNotice(null)} className="btn-icon" style={{ color: '#fff', width: 22, height: 22 }}>
              <X size={13} />
            </button>
          </div>
        )}

        {simError && (
          <div style={{ padding: '8px 16px', background: 'var(--status-critical)', color: '#fff', fontSize: 12, fontWeight: 500, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{simError}</span>
            <button onClick={() => setSimError(null)} className="btn-icon" style={{ color: '#fff', width: 22, height: 22 }}>
              <X size={13} />
            </button>
          </div>
        )}

        <div className="modal-body">
          {simulationResult ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                  <span className={`badge ${simulationResult.riskScore >= 80 ? 'badge-critical' : 'badge-warning'}`}>
                    Risk Score: {simulationResult.riskScore} / 100 ({simulationResult.severity})
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Simulation Drill</span>
                </div>
                <h4 style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                  {simulationResult.title}
                </h4>
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                  {simulationResult.summary}
                </p>
              </div>

              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 11, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600 }}>
                  Recommended Directives
                </div>
                <ul style={{ paddingLeft: 18, fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.6, margin: 0 }}>
                  {simulationResult.recommendedActions && typeof simulationResult.recommendedActions === 'string'
                    ? JSON.parse(simulationResult.recommendedActions).map((act: string, idx: number) => <li key={idx}>{act}</li>)
                    : Array.isArray(simulationResult.recommendedActions)
                    ? simulationResult.recommendedActions.map((act: string, idx: number) => <li key={idx}>{act}</li>)
                    : <li>Mobilize district emergency operations center.</li>}
                </ul>
              </div>

              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 11, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600 }}>
                  Suggested Pre-Positioning
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {simulationResult.recommendedPrepositioning && typeof simulationResult.recommendedPrepositioning === 'string'
                    ? JSON.parse(simulationResult.recommendedPrepositioning).map((pos: any, idx: number) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '6px 10px',
                            borderRadius: 6,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                            fontSize: 12
                          }}
                        >
                          <span style={{ fontWeight: 600 }}>
                            {pos.quantity}x {pos.resourceType || pos.resource_type}
                          </span>
                          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                            {pos.targetStation || 'Central Relief Hub'}
                          </span>
                        </div>
                      ))
                    : <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>NDRF battalions and quick response teams alerted.</div>}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setSimulationResult(null)} className="btn btn-secondary" style={{ flex: 1, padding: 10 }}>
                  New Drill
                </button>
                <button onClick={onClose} className="btn btn-primary" style={{ flex: 1, padding: 10 }}>
                  View on Map
                </button>
              </div>
            </div>
          ) : activeTab === 'presets' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))', gap: 10 }}>
                {PRESETS.map((preset) => (
                  <div
                    key={preset.id}
                    onClick={() => handleApplyPreset(preset)}
                    style={{
                      padding: 12,
                      borderRadius: 6,
                      border: `1px solid ${scenarioName === preset.name ? 'var(--tiranga-saffron)' : 'var(--border-subtle)'}`,
                      background: scenarioName === preset.name ? 'var(--tiranga-saffron-bg)' : 'var(--bg-card)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="badge badge-info" style={{ fontSize: 10 }}>{preset.badge}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {ZONE_COORDINATES[preset.zoneId]?.name?.split(' ')[0]}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{preset.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{preset.description}</div>
                    <div style={{ marginTop: 'auto', display: 'flex', gap: 10, fontSize: 11, color: 'var(--text-muted)', paddingTop: 4 }}>
                      <span>Casualties: <b style={{ color: 'var(--status-critical)' }}>{preset.estimatedCasualties}</b></span>
                      <span>Trapped: <b style={{ color: 'var(--status-high)' }}>{preset.estimatedTrapped}</b></span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 12, fontWeight: 500 }}>
                    <input
                      type="checkbox"
                      checked={injectIncidents}
                      onChange={(e) => setInjectIncidents(e.target.checked)}
                      style={{ accentColor: 'var(--tiranga-saffron)', width: 15, height: 15 }}
                    />
                    <span>Inject test distress reports into Incident Queue</span>
                  </label>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Scenario: <b style={{ color: 'var(--text-primary)' }}>{scenarioName || 'Default'}</b>
                  </span>
                </div>

                <button onClick={handleRunSimulation} disabled={simulating} className="btn btn-saffron" style={{ padding: '10px 16px', fontSize: 13 }}>
                  <Play size={14} />
                  <span>{simulating ? 'Running Simulation...' : 'Run Selected Drill'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="form-label">Target Sector</label>
                <select value={selectedZone} onChange={(e) => setSelectedZone(e.target.value)} className="form-select">
                  {Object.entries(ZONE_COORDINATES).map(([key, val]) => (
                    <option key={key} value={key}>
                      {val.name} ({val.lat.toFixed(2)}°N, {val.lon.toFixed(2)}°E)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label">Hazard Type</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 6 }}>
                  {hazardClasses.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => setRiskType(item.type)}
                      className="btn btn-secondary"
                      style={{
                        justifyContent: 'flex-start',
                        borderColor: riskType === item.type ? 'var(--accent-blue)' : undefined,
                        background: riskType === item.type ? 'var(--bg-active)' : undefined,
                        fontSize: 11.5
                      }}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {liveWeather && (
                <div style={{ padding: 10, background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CloudRain size={12} color="var(--accent-cyan)" /> Current Sector Baseline
                  </div>
                  <div className="num-tabular" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    <span>Temp: {liveWeather.temperatureCelsius}°C</span>
                    <span>Wind: {liveWeather.windSpeedKmh} km/h</span>
                    <span>Rain: {liveWeather.precipitationMmHr} mm/h</span>
                  </div>
                </div>
              )}

              {riskType === 'FLOOD' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <label className="form-label" style={{ margin: 0 }}>River Gauge Surge</label>
                      <span className="num-tabular" style={{ fontSize: 12, fontWeight: 600 }}>{gaugeSurge}%</span>
                    </div>
                    <input type="range" min="20" max="100" value={gaugeSurge} onChange={(e) => setGaugeSurge(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-blue)' }} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <label className="form-label" style={{ margin: 0 }}>Rainfall Rate</label>
                      <span className="num-tabular" style={{ fontSize: 12, fontWeight: 600 }}>{precipRate} mm/hr</span>
                    </div>
                    <input type="range" min="10" max="220" value={precipRate} onChange={(e) => setPrecipRate(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-blue)' }} />
                  </div>
                </div>
              )}

              {riskType === 'CYCLONE' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <label className="form-label" style={{ margin: 0 }}>Wind Velocity</label>
                    <span className="num-tabular" style={{ fontSize: 12, fontWeight: 600 }}>{windSpeed} km/h</span>
                  </div>
                  <input type="range" min="50" max="240" value={windSpeed} onChange={(e) => setWindSpeed(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-blue)' }} />
                </div>
              )}

              {riskType === 'EARTHQUAKE' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <label className="form-label" style={{ margin: 0 }}>Magnitude</label>
                      <span className="num-tabular" style={{ fontSize: 12, fontWeight: 600 }}>M{earthquakeMag}</span>
                    </div>
                    <input type="range" min="4.0" max="8.5" step="0.1" value={earthquakeMag} onChange={(e) => setEarthquakeMag(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-blue)' }} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <label className="form-label" style={{ margin: 0 }}>Depth</label>
                      <span className="num-tabular" style={{ fontSize: 12, fontWeight: 600 }}>{hypoDepth} km</span>
                    </div>
                    <input type="range" min="5" max="70" value={hypoDepth} onChange={(e) => setHypoDepth(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-blue)' }} />
                  </div>
                </div>
              )}

              <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <label className="form-label" style={{ margin: 0 }}>Casualties</label>
                    <span className="num-tabular" style={{ fontSize: 12, fontWeight: 600, color: 'var(--status-critical)' }}>{estimatedCasualties}</span>
                  </div>
                  <input type="range" min="0" max="60" value={estimatedCasualties} onChange={(e) => setEstimatedCasualties(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--status-critical)' }} />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <label className="form-label" style={{ margin: 0 }}>Trapped</label>
                    <span className="num-tabular" style={{ fontSize: 12, fontWeight: 600, color: 'var(--status-high)' }}>{estimatedTrapped}</span>
                  </div>
                  <input type="range" min="0" max="80" value={estimatedTrapped} onChange={(e) => setEstimatedTrapped(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--status-high)' }} />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={injectIncidents}
                  onChange={(e) => setInjectIncidents(e.target.checked)}
                  style={{ accentColor: 'var(--tiranga-saffron)', width: 15, height: 15 }}
                />
                <span>Inject test distress reports into Incident Queue</span>
              </label>

              <button onClick={handleRunSimulation} disabled={simulating} className="btn btn-saffron" style={{ padding: '10px 16px', fontSize: 13 }}>
                <Play size={14} />
                <span>{simulating ? 'Running Simulation...' : 'Run Custom Drill'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
