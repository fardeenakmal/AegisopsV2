import React, { useState } from 'react';
import {
  Truck,
  CheckSquare,
  Square,
  Navigation,
  CheckCircle,
  Radio,
  FileCheck,
  RefreshCw,
  Route,
  MapPin
} from 'lucide-react';
import { Resource, Incident } from '../types';
import { updateResourceStatus, fetchTacticalRoute } from '../services/api';
import { offlineStorageService } from '../services/offlineStorageService';

interface ResponderViewProps {
  resources: Resource[];
  incidents: Incident[];
  onStatusUpdated: () => void;
}

export const ResponderView: React.FC<ResponderViewProps> = ({
  resources,
  incidents,
  onStatusUpdated
}) => {
  const [selectedUnitId, setSelectedUnitId] = useState<string>(resources[0]?.id || 'res-amb-1');
  const [completedItems, setCompletedItems] = useState<Set<string>>(new Set());
  const [responderNotes, setResponderNotes] = useState('');
  const [activeRoute, setActiveRoute] = useState<any>(null);
  const [updating, setUpdating] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const currentUnit = resources.find((r) => r.id === selectedUnitId) || resources[0];
  const activeIncident = incidents.find((i) => i.status === 'DISPATCHED' || i.status === 'ON_SCENE');

  React.useEffect(() => {
    if (!currentUnit || !activeIncident) {
      setActiveRoute(null);
      return;
    }
    const loadRoute = async () => {
      try {
        const r = await fetchTacticalRoute(
          currentUnit.latitude,
          currentUnit.longitude,
          activeIncident.latitude,
          activeIncident.longitude
        );
        setActiveRoute(r);
      } catch (err) {
        console.warn('[Tactical Route Fetch Error]', err);
      }
    };
    loadRoute();
  }, [currentUnit?.latitude, currentUnit?.longitude, activeIncident?.latitude, activeIncident?.longitude]);

  const toggleChecklist = (item: string) => {
    const next = new Set(completedItems);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    setCompletedItems(next);
  };

  const handleStatusChange = async (status: string) => {
    if (!currentUnit) return;
    setUpdating(true);
    try {
      const { isOfflineQueued } = await offlineStorageService.queueOrExecute(
        'UPDATE_RESPONDER_STATUS',
        { id: currentUnit.id, status: { status, notes: responderNotes || undefined } },
        () => updateResourceStatus(currentUnit.id, { status, notes: responderNotes || undefined })
      );

      if (isOfflineQueued) {
        showToast(`Offline: status update for ${currentUnit.callSign} queued locally.`);
      } else {
        showToast(`${currentUnit.callSign} marked as ${status}.`);
      }
      onStatusUpdated();
    } catch (e: any) {
      showToast(`Update failed: ${e.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const defaultChecklist = [
    'Emergency beacon & radio transponder active',
    'Life support monitors & pumps calibrated',
    'Hydraulic cutter & extrication tools ready',
    'Paramedic trauma kits & dressings prepped',
    'Personnel PPE & respirator checked'
  ];

  return (
    <div style={{ maxWidth: 820, width: '100%', margin: '0 auto', padding: '4px 0 24px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {toastMsg && (
        <div
          className="toast-notification"
          style={{
            position: 'fixed',
            top: 16,
            right: 16,
            zIndex: 9999,
            padding: '10px 14px',
            fontSize: 12,
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <CheckCircle size={14} color="var(--accent-cyan)" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Unit Selector Header */}
      <div className="card" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Truck size={17} color="var(--text-secondary)" />
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Field Fleet Units
              </h2>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Active unit telemetry, dispatch brief, and status updates
              </span>
            </div>
          </div>

          <button
            onClick={onStatusUpdated}
            disabled={updating}
            className="btn btn-secondary"
            style={{ padding: '4px 10px', fontSize: 11.5 }}
          >
            <RefreshCw size={12} className={updating ? 'spin-anim' : ''} />
            <span>{updating ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>

        <select
          value={selectedUnitId}
          onChange={(e) => setSelectedUnitId(e.target.value)}
          className="form-select"
          style={{ width: '100%', fontSize: 12.5, height: 36 }}
          aria-label="Select Fleet Unit"
        >
          {resources.map((r) => (
            <option key={r.id} value={r.id}>
              {r.callSign} &bull; {r.type} ({r.status})
            </option>
          ))}
        </select>
      </div>

      {currentUnit && (
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Unit Status Header */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              paddingBottom: 12,
              borderBottom: '1px solid var(--border-subtle)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{currentUnit.callSign}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  Base: {currentUnit.baseStationName}
                </div>
              </div>

              <span
                className={`badge ${
                  currentUnit.status === 'AVAILABLE'
                    ? 'badge-success'
                    : currentUnit.status === 'DISPATCHED'
                    ? 'badge-medium'
                    : 'badge-critical'
                }`}
              >
                <span className="badge-dot" />
                {currentUnit.status}
              </span>
            </div>

            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Radio size={12} />
              <span>Radio:</span>
              <span className="num-tabular" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                {currentUnit.contactRadio || 'VHF 156.800 MHz'}
              </span>
              <span>&bull; Crew: {currentUnit.crewCount} personnel</span>
            </div>
          </div>

          {/* Active Mission Brief */}
          <div
            style={{
              background: 'var(--bg-surface)',
              padding: 12,
              borderRadius: 6,
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Navigation size={12} /> Active Mission Brief
            </div>

            {activeIncident ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {activeIncident.title}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={12} color="var(--text-muted)" />
                  <span>{activeIncident.address}</span>
                </div>

                {activeRoute && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
                    <span className="badge badge-info num-tabular" style={{ fontSize: 11 }}>
                      <Route size={11} /> {activeRoute.durationMinutes} min &bull; {(activeRoute.distanceMeters / 1000).toFixed(1)} km
                    </span>
                    {activeRoute.isImpassableDueToFlood && (
                      <span className="badge badge-critical" style={{ fontSize: 10.5 }}>
                        Flood Detour Active
                      </span>
                    )}
                  </div>
                )}

                <div style={{ fontSize: 11.5, color: 'var(--status-critical)', marginTop: 2 }}>
                  Casualties: <b className="num-tabular">{activeIncident.estimatedCasualties}</b> &bull; Trapped:{' '}
                  <b className="num-tabular">{activeIncident.estimatedTrapped}</b>
                </div>

                {activeRoute && activeRoute.turnByTurnInstructions?.length > 0 && (
                  <div
                    style={{
                      marginTop: 6,
                      padding: 10,
                      background: 'var(--bg-input)',
                      borderRadius: 6,
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4
                    }}
                  >
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                      Turn-by-Turn Route
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, maxHeight: 110, overflowY: 'auto' }}>
                      {activeRoute.turnByTurnInstructions.map((step: string, idx: number) => (
                        <div key={idx} style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', gap: 6 }}>
                          <span className="num-tabular" style={{ color: 'var(--text-muted)', minWidth: 16 }}>
                            {idx + 1}.
                          </span>
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: 12, margin: 0 }}>
                No active dispatch assigned. Standing by on primary radio channel.
              </p>
            )}
          </div>

          {/* Safety Checklist */}
          <div>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
              <FileCheck size={12} /> Pre-Deployment Checklist
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {defaultChecklist.map((item, idx) => {
                const isChecked = completedItems.has(item);
                return (
                  <div
                    key={idx}
                    onClick={() => toggleChecklist(item)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 6,
                      background: isChecked ? 'var(--status-success-bg)' : 'var(--bg-surface)',
                      border: `1px solid ${isChecked ? 'var(--status-success-border)' : 'var(--border-subtle)'}`,
                      cursor: 'pointer',
                      fontSize: 12,
                      color: isChecked ? 'var(--status-success)' : 'var(--text-secondary)'
                    }}
                  >
                    {isChecked ? <CheckSquare size={15} /> : <Square size={15} color="var(--text-muted)" />}
                    <span>{item}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Squad Status Controls */}
          <div>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8 }}>
              Update Squad Status
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8, marginBottom: 12 }}>
              <button
                onClick={() => handleStatusChange('DISPATCHED')}
                disabled={updating}
                className="btn btn-secondary"
                style={{
                  borderColor: currentUnit.status === 'DISPATCHED' ? 'var(--status-high)' : undefined,
                  color: currentUnit.status === 'DISPATCHED' ? 'var(--status-high)' : undefined
                }}
              >
                En Route
              </button>
              <button
                onClick={() => handleStatusChange('ON_SCENE')}
                disabled={updating}
                className="btn btn-secondary"
                style={{
                  borderColor: currentUnit.status === 'ON_SCENE' ? 'var(--status-critical)' : undefined,
                  color: currentUnit.status === 'ON_SCENE' ? 'var(--status-critical)' : undefined
                }}
              >
                On Scene
              </button>
              <button
                onClick={() => handleStatusChange('AVAILABLE')}
                disabled={updating}
                className="btn btn-primary"
              >
                Ready / Clear
              </button>
            </div>

            <div>
              <label className="form-label">On-Scene Notes</label>
              <textarea
                value={responderNotes}
                onChange={(e) => setResponderNotes(e.target.value)}
                placeholder="Log field observations or handover notes..."
                className="form-input"
                rows={2}
                style={{ resize: 'none' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
