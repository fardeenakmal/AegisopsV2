import React, { useState, useEffect } from 'react';
import { X, MapPin, CloudRain, Navigation, Route } from 'lucide-react';
import { Incident, SeverityLabel, Hospital } from '../types';
import {
  dispatchResource,
  fetchSuggestedResources,
  operatorOverrideIncident,
  fetchLiveWeather,
  fetchHospitals
} from '../services/api';

interface IncidentDetailModalProps {
  incident: Incident;
  currentUser?: any;
  onClose: () => void;
  onIncidentUpdated: (incident: Incident) => void;
}

export const IncidentDetailModal: React.FC<IncidentDetailModalProps> = ({
  incident,
  currentUser,
  onClose,
  onIncidentUpdated
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'reports' | 'dispatch' | 'override'>('overview');
  const [siteWeather, setSiteWeather] = useState<any>(null);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [suggestedUnits, setSuggestedUnits] = useState<any[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');

  const [ambulancesCount, setAmbulancesCount] = useState(incident.needsSummary?.ambulances || 1);
  const [fireTrucksCount, setFireTrucksCount] = useState(incident.needsSummary?.fireTrucks || 1);
  const [boatsCount, setBoatsCount] = useState(incident.needsSummary?.boats || 0);
  const [sarTeamsCount, setSarTeamsCount] = useState(incident.needsSummary?.sarTeams || 1);
  const [taskBrief, setTaskBrief] = useState(`Immediate emergency rescue and triage deployment at ${incident.address}`);
  const [dispatching, setDispatching] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' | 'warning' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' | 'warning' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3800);
  };

  const [overrideSeverity, setOverrideSeverity] = useState<SeverityLabel>(incident.severityLabel);
  const [overrideScore, setOverrideScore] = useState(incident.severityScore);
  const [overrideStatus] = useState(incident.status);
  const [overrideReason, setOverrideReason] = useState('');
  const [overriding, setOverriding] = useState(false);

  useEffect(() => {
    const loadWeatherAndHospitals = async () => {
      try {
        const [weather, hospList, units] = await Promise.all([
          fetchLiveWeather(incident.latitude, incident.longitude),
          fetchHospitals(incident.zoneId),
          fetchSuggestedResources(incident.id)
        ]);
        setSiteWeather(weather);
        setHospitals(hospList);
        setSuggestedUnits(units || []);
        if (units && units.length > 0) {
          setSelectedUnitId(units[0].id);
        }
      } catch (e) {
        console.error('Error fetching incident metadata:', e);
      }
    };
    loadWeatherAndHospitals();
  }, [incident.latitude, incident.longitude, incident.zoneId, incident.id]);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setDispatching(true);
    try {
      const targetUnitId = selectedUnitId || suggestedUnits[0]?.id;
      if (targetUnitId) {
        await dispatchResource({
          incidentId: incident.id,
          resourceId: targetUnitId,
          assignedByUserId: currentUser?.id || currentUser?.username || 'dispatcher',
          customTaskBrief: taskBrief
        });
      }
      showToast('Dispatch transmitted. Response unit en route.', 'success');
      setTimeout(() => {
        onIncidentUpdated({
          ...incident,
          status: 'DISPATCHED',
          dispatchedAt: new Date().toISOString()
        });
        onClose();
      }, 900);
    } catch (err: any) {
      showToast(`Dispatch notice: ${err.message}`, 'error');
    } finally {
      setDispatching(false);
    }
  };

  const handleOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideReason.trim()) {
      showToast('Override reason is required for audit compliance.', 'warning');
      return;
    }
    setOverriding(true);
    try {
      const updated = await operatorOverrideIncident(incident.id, {
        actorId: currentUser?.id || currentUser?.username || 'dispatcher',
        actorName: currentUser?.fullName || currentUser?.username || 'Authorized Operator',
        severityLabel: overrideSeverity,
        severityScore: overrideScore,
        status: overrideStatus,
        overrideReason
      });
      showToast('Operator override recorded in audit log.', 'success');
      setTimeout(() => {
        onIncidentUpdated(updated);
        onClose();
      }, 900);
    } catch (err: any) {
      showToast(`Override failed: ${err.message}`, 'error');
    } finally {
      setOverriding(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 760 }}>
        {toastMsg && (
          <div
            style={{
              padding: '8px 16px',
              background:
                toastMsg.type === 'error'
                  ? 'var(--status-critical)'
                  : toastMsg.type === 'warning'
                  ? 'var(--status-high)'
                  : 'var(--status-success)',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span>{toastMsg.text}</span>
            <button onClick={() => setToastMsg(null)} className="btn-icon" style={{ color: '#fff', width: 22, height: 22 }}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
            <span className="num-tabular font-mono" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              #{incident.trackingCode}
            </span>
            <span className="badge badge-secondary" style={{ fontSize: 10 }}>{incident.type}</span>
            <span
              className={`badge ${
                incident.severityLabel === 'CRITICAL'
                  ? 'badge-critical'
                  : incident.severityLabel === 'HIGH'
                  ? 'badge-high'
                  : 'badge-medium'
              }`}
              style={{ fontSize: 10 }}
            >
              {incident.severityLabel} ({incident.severityScore.toFixed(0)}/100)
            </span>
            <span className="badge badge-info" style={{ fontSize: 10 }}>{incident.status}</span>
          </div>

          <button onClick={onClose} className="btn-icon" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="touch-scroll-x tab-underline-group"
          style={{
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-subtle)',
            padding: '0 12px',
            flexShrink: 0
          }}
        >
          {(() => {
            const isStaff =
              currentUser?.role === 'ADMIN' ||
              currentUser?.role === 'DISPATCHER' ||
              currentUser?.role === 'FIELD_RESPONDER';
            const tabs = [
              { id: 'overview', label: 'Overview & Media' },
              { id: 'reports', label: `Reports (${incident.reports?.length || incident.reportCount})` },
              ...(isStaff
                ? [
                    { id: 'dispatch', label: 'Dispatch' },
                    { id: 'override', label: 'Override' }
                  ]
                : [])
            ];
            return tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`tab-underline-btn ${activeTab === tab.id ? 'active' : ''}`}
                style={{ padding: '10px 12px', fontSize: 12 }}
              >
                {tab.label}
              </button>
            ));
          })()}
        </div>

        {/* Body */}
        <div className="modal-body">
          {activeTab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.35, marginBottom: 4 }}>
                  {incident.title}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                  <MapPin size={12} color="var(--text-muted)" />
                  <span>{incident.address}</span>
                  <span className="num-tabular" style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>
                    ({incident.latitude.toFixed(4)}°N, {incident.longitude.toFixed(4)}°E)
                  </span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
                <div className="card" style={{ padding: 10 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Trapped</div>
                  <div className="num-tabular" style={{ fontSize: 18, fontWeight: 700, color: 'var(--status-critical)', marginTop: 2 }}>
                    {incident.estimatedTrapped}
                  </div>
                </div>
                <div className="card" style={{ padding: 10 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Casualties</div>
                  <div className="num-tabular" style={{ fontSize: 18, fontWeight: 700, color: 'var(--status-critical)', marginTop: 2 }}>
                    {incident.estimatedCasualties}
                  </div>
                </div>
                <div className="card" style={{ padding: 10 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Reports</div>
                  <div className="num-tabular" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
                    {incident.reportCount}
                  </div>
                </div>
                <div className="card" style={{ padding: 10 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>SLA Target</div>
                  <div className="num-tabular" style={{ fontSize: 18, fontWeight: 700, color: 'var(--status-high)', marginTop: 2 }}>
                    {incident.slaTargetMinutes}m
                  </div>
                </div>
              </div>

              {siteWeather && (
                <div
                  style={{
                    padding: 10,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 6,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600 }}>
                    <CloudRain size={13} color="var(--accent-cyan)" />
                    <span>Site Weather: {siteWeather.weatherDescription}</span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto', fontWeight: 400 }}>Open-Meteo</span>
                  </div>
                  <div className="num-tabular" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    <span>Temp: {siteWeather.temperatureCelsius}°C</span>
                    <span>Wind: {siteWeather.windSpeedKmh} km/h</span>
                    <span>Rain: {siteWeather.precipitationMmHr} mm/h</span>
                    <span>Pressure: {siteWeather.surfacePressureHpa} hPa</span>
                  </div>
                </div>
              )}

              <div className="card" style={{ padding: 12 }}>
                <div style={{ fontSize: 10.5, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8 }}>
                  Requested Resources
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {incident.needsSummary?.ambulances ? (
                    <span className="badge badge-critical">{incident.needsSummary.ambulances} Ambulances</span>
                  ) : null}
                  {incident.needsSummary?.fireTrucks ? (
                    <span className="badge badge-high">{incident.needsSummary.fireTrucks} Fire Tenders</span>
                  ) : null}
                  {incident.needsSummary?.boats ? (
                    <span className="badge badge-info">{incident.needsSummary.boats} Rescue Boats</span>
                  ) : null}
                  {incident.needsSummary?.extricationJaws ? (
                    <span className="badge badge-secondary">Extrication Gear</span>
                  ) : null}
                  {hospitals.length > 0 && (
                    <span className="badge badge-secondary">{hospitals.length} Nearby Hospitals</span>
                  )}
                </div>
              </div>

              {(incident.mediaUrls?.length || 0) > 0 && (
                <div className="card" style={{ padding: 12 }}>
                  <div style={{ fontSize: 10.5, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8 }}>
                    Submitted Photos ({incident.mediaUrls?.length})
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 6 }}>
                    {incident.mediaUrls!.map((src, idx) => (
                      <a key={idx} href={src} target="_blank" rel="noopener noreferrer">
                        <img
                          src={src}
                          alt={`Evidence ${idx + 1}`}
                          style={{ width: '100%', height: 74, objectFit: 'cover', borderRadius: 5, border: '1px solid var(--border-subtle)' }}
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {(incident.videoUrls?.length || 0) > 0 && (
                <div className="card" style={{ padding: 12 }}>
                  <div style={{ fontSize: 10.5, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 6 }}>
                    Submitted Video Links ({incident.videoUrls?.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {incident.videoUrls!.map((url, idx) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 11.5, color: 'var(--accent-cyan)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      >
                        {url}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {incident.reports && incident.reports.length > 0 ? (
                incident.reports.map((rep) => (
                  <div key={rep.id} className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="num-tabular" style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent-cyan)' }}>{rep.trackingId}</span>
                        {rep.detectedLanguage && rep.detectedLanguage !== 'en' && (
                          <span className="badge badge-secondary" style={{ fontSize: 9.5, textTransform: 'uppercase' }}>
                            {rep.detectedLanguage}
                          </span>
                        )}
                        {rep.submissionChannel?.includes('VOICE') && (
                          <span className="badge badge-success" style={{ fontSize: 9.5 }}>Voice</span>
                        )}
                      </div>
                      <span className="badge badge-success" style={{ fontSize: 10 }}>
                        Confidence: {(rep.authenticityScore * 100).toFixed(0)}%
                      </span>
                    </div>

                    <div style={{ fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.45 }}>{rep.rawText}</div>

                    {rep.normalizedText && rep.normalizedText !== rep.rawText && (
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', background: 'var(--bg-subtle)', padding: '6px 8px', borderRadius: 4, border: '1px solid var(--border-subtle)' }}>
                        <b>Translation:</b> {rep.normalizedText}
                      </div>
                    )}

                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>{rep.submissionChannel}</span>
                      <span>{new Date(rep.submittedAt).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: 12 }}>
                  No individual citizen reports attached.
                </div>
              )}
            </div>
          )}

          {activeTab === 'dispatch' && (
            <form onSubmit={handleDispatch} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="card" style={{ padding: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 4 }}>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Route size={13} /> Ranked Nearest Units (OSRM)
                  </div>
                  <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Road distance &amp; ETA</span>
                </div>

                {suggestedUnits.length === 0 ? (
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: 6 }}>
                    Calculating road routes for available units...
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {suggestedUnits.map((u) => {
                      const isSelected = (selectedUnitId || suggestedUnits[0]?.id) === u.id;
                      return (
                        <div
                          key={u.id}
                          onClick={() => {
                            setSelectedUnitId(u.id);
                            if (u.routeDetails?.turnByTurnInstructions?.length > 0) {
                              setTaskBrief(
                                `PRIORITY DISPATCH to ${incident.address}. Road Distance: ${(u.distanceMeters / 1000).toFixed(1)} km, ETA: ${u.etaMinutes} mins. Route: ${u.routeDetails.turnByTurnInstructions.slice(0, 3).join('; ')}`
                              );
                            }
                          }}
                          style={{
                            padding: '8px 10px',
                            background: isSelected ? 'var(--bg-active)' : 'var(--bg-surface)',
                            border: `1px solid ${isSelected ? 'var(--accent-blue)' : 'var(--border-subtle)'}`,
                            borderRadius: 6,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <input
                              type="radio"
                              name="selected_resource"
                              checked={isSelected}
                              onChange={() => setSelectedUnitId(u.id)}
                              style={{ accentColor: 'var(--accent-blue)' }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{u.callSign}</div>
                              <div style={{ fontSize: 10.5, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {u.baseStationName} &bull; Crew: {u.crewCount}
                              </div>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div className="num-tabular" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-cyan)' }}>
                              {u.etaMinutes} min
                            </div>
                            <div className="num-tabular" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                              {(u.distanceMeters / 1000).toFixed(1)} km
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {(() => {
                const curSelected = suggestedUnits.find((u) => u.id === (selectedUnitId || suggestedUnits[0]?.id));
                const instructions: string[] = curSelected?.routeDetails?.turnByTurnInstructions || [];
                if (instructions.length === 0) return null;

                return (
                  <div className="card" style={{ padding: 10 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
                      <Navigation size={11} /> Driving Directions
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, maxHeight: 110, overflowY: 'auto' }}>
                      {instructions.map((step, idx) => (
                        <div key={idx} style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', gap: 6 }}>
                          <span className="num-tabular" style={{ color: 'var(--text-muted)', minWidth: 16 }}>{idx + 1}.</span>
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
                <div>
                  <label className="form-label">Ambulances</label>
                  <input type="number" min={0} value={ambulancesCount} onChange={(e) => setAmbulancesCount(parseInt(e.target.value) || 0)} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Fire Trucks</label>
                  <input type="number" min={0} value={fireTrucksCount} onChange={(e) => setFireTrucksCount(parseInt(e.target.value) || 0)} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Rescue Boats</label>
                  <input type="number" min={0} value={boatsCount} onChange={(e) => setBoatsCount(parseInt(e.target.value) || 0)} className="form-input" />
                </div>
                <div>
                  <label className="form-label">SAR Squads</label>
                  <input type="number" min={0} value={sarTeamsCount} onChange={(e) => setSarTeamsCount(parseInt(e.target.value) || 0)} className="form-input" />
                </div>
              </div>

              <div>
                <label className="form-label">Mission Brief</label>
                <textarea
                  rows={2}
                  value={taskBrief}
                  onChange={(e) => setTaskBrief(e.target.value)}
                  className="form-input"
                  style={{ resize: 'none' }}
                />
              </div>

              <button type="submit" disabled={dispatching} className="btn btn-danger" style={{ padding: '10px', fontSize: 13 }}>
                {dispatching ? 'Dispatching...' : 'Confirm & Dispatch Unit'}
              </button>
            </form>
          )}

          {activeTab === 'override' && (
            <form onSubmit={handleOverride} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="form-label">Severity</label>
                  <select
                    value={overrideSeverity}
                    onChange={(e) => setOverrideSeverity(e.target.value as SeverityLabel)}
                    className="form-select"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>

                <div>
                  <label className="form-label">Score (0-100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={overrideScore}
                    onChange={(e) => setOverrideScore(parseFloat(e.target.value) || 0)}
                    className="form-input"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Audit Justification *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Document reason for manual severity override..."
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  className="form-input"
                  style={{ resize: 'none' }}
                />
              </div>

              <button type="submit" disabled={overriding} className="btn btn-primary" style={{ padding: '10px', fontSize: 12.5 }}>
                {overriding ? 'Saving...' : 'Save Override'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
