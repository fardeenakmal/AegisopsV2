import React, { useState } from 'react';
import {
  Building2,
  RefreshCw,
  Plus,
  Minus,
  CheckCircle2,
  ShieldAlert,
  Phone,
  MapPin
} from 'lucide-react';
import { updateHospitalCapacity } from '../services/api';

interface HospitalTriagePanelProps {
  hospitals: any[];
  onCapacityUpdated: () => void;
}

export const HospitalTriagePanel: React.FC<HospitalTriagePanelProps> = ({
  hospitals,
  onCapacityUpdated
}) => {
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(hospitals[0]?.id || '');
  const [isUpdating, setIsUpdating] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const selectedHospital = hospitals.find((h) => h.id === selectedHospitalId) || hospitals[0];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleAdjustBed = async (type: 'availableBeds' | 'availableIcuBeds', delta: number) => {
    if (!selectedHospital) return;
    setIsUpdating(true);
    try {
      const currentVal = selectedHospital[type] ?? 50;
      const newVal = Math.max(0, currentVal + delta);
      await updateHospitalCapacity(selectedHospital.id, { [type]: newVal });
      showToast(`${selectedHospital.name}: ${type === 'availableBeds' ? 'General Beds' : 'ICU Beds'} updated to ${newVal}`);
      onCapacityUpdated();
    } catch (err: any) {
      showToast(`Update failed: ${err.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleMCI = async () => {
    if (!selectedHospital) return;
    setIsUpdating(true);
    try {
      const newMci = !selectedHospital.massCasualtyMode;
      await updateHospitalCapacity(selectedHospital.id, { massCasualtyMode: newMci });
      showToast(
        newMci
          ? `Mass Casualty Protocol activated for ${selectedHospital.name}`
          : `Mass Casualty Protocol deactivated for ${selectedHospital.name}`
      );
      onCapacityUpdated();
    } catch (err: any) {
      showToast(`MCI update failed: ${err.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  if (!selectedHospital) {
    return (
      <div className="card" style={{ padding: 36, textAlign: 'center', margin: '16px auto', maxWidth: 600 }}>
        <Building2 size={28} color="var(--text-muted)" style={{ margin: '0 auto 10px' }} />
        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
          No hospital facilities loaded for this sector
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
          Use Sync OSM on the map or select a regional metro sector to load local hospitals.
        </div>
      </div>
    );
  }

  const totalBeds = selectedHospital.totalBeds ?? 0;
  const availBeds = selectedHospital.availableBeds ?? 0;
  const totalIcu = selectedHospital.totalIcuBeds ?? 0;
  const availIcu = selectedHospital.availableIcuBeds ?? 0;

  const bedOccupancy = totalBeds > 0 ? Math.min(100, Math.max(0, Math.round(((totalBeds - availBeds) / totalBeds) * 100))) : 0;
  const icuOccupancy = totalIcu > 0 ? Math.min(100, Math.max(0, Math.round(((totalIcu - availIcu) / totalIcu) * 100))) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 0 24px', maxWidth: 1100, width: '100%', margin: '0 auto' }}>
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
          <CheckCircle2 size={14} color="var(--accent-cyan)" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header & Selector */}
      <div className="card" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Building2 size={17} color="var(--text-secondary)" />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                  Hospital Capacity &amp; Triage
                </h2>
                <span className="gh-counter">{hospitals.length}</span>
              </div>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                Bed availability and trauma surge controls across district facilities
              </p>
            </div>
          </div>

          <button
            onClick={onCapacityUpdated}
            disabled={isUpdating}
            className="btn btn-secondary"
            style={{ padding: '4px 10px', fontSize: 11.5 }}
          >
            <RefreshCw size={12} className={isUpdating ? 'spin-anim' : ''} />
            <span>{isUpdating ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>

        <select
          value={selectedHospital.id}
          onChange={(e) => setSelectedHospitalId(e.target.value)}
          className="form-select"
          style={{ width: '100%', fontSize: 12.5, height: 36 }}
          aria-label="Select Hospital"
        >
          {hospitals.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name} {h.totalBeds > 0 ? `• ${h.availableBeds}/${h.totalBeds} beds` : '• capacity unreported'}
            </option>
          ))}
        </select>
      </div>

      {/* Main Grid */}
      <div className="grid-responsive-2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: 10 }}>
        {/* Left: Capacity Gauges */}
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                {selectedHospital.name}
              </h3>
              <p style={{ fontSize: 11.5, color: 'var(--text-secondary)', margin: '3px 0 0', display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                <MapPin size={11} color="var(--text-muted)" />
                <span>{selectedHospital.address || 'Emergency Sector'}</span>
                {selectedHospital.latitude && (
                  <span className="font-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    ({selectedHospital.latitude.toFixed(4)}°N, {selectedHospital.longitude.toFixed(4)}°E)
                  </span>
                )}
              </p>
            </div>

            <button
              onClick={handleToggleMCI}
              className={`btn ${selectedHospital.massCasualtyMode ? 'btn-danger' : 'btn-secondary'}`}
              style={{ padding: '5px 10px', fontSize: 11.5 }}
            >
              <ShieldAlert size={13} />
              <span>{selectedHospital.massCasualtyMode ? 'MCI Active' : 'Activate MCI Surge'}</span>
            </button>
          </div>

          {/* General Beds */}
          <div style={{ padding: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              <span>General Emergency Beds</span>
              <span
                className="num-tabular"
                style={{ color: totalBeds === 0 ? 'var(--text-muted)' : bedOccupancy > 85 ? 'var(--status-critical)' : 'var(--status-success)' }}
              >
                {totalBeds > 0 ? `${availBeds} available (${100 - bedOccupancy}%)` : 'Unreported'}
              </span>
            </div>
            <div className="num-tabular" style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>
              {totalBeds > 0 ? `${totalBeds - availBeds} occupied / ${totalBeds} total` : 'Bed capacity not tagged in OpenStreetMap'}
            </div>
            <div style={{ width: '100%', height: 6, background: 'var(--bg-active)', borderRadius: 3, overflow: 'hidden' }}>
              <div
                style={{
                  width: `${bedOccupancy}%`,
                  height: '100%',
                  background: bedOccupancy > 85 ? 'var(--status-critical)' : bedOccupancy > 70 ? 'var(--status-high)' : 'var(--status-success)',
                  transition: 'width 0.25s ease'
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button
                disabled={isUpdating || totalBeds === 0}
                onClick={() => handleAdjustBed('availableBeds', -1)}
                className="btn btn-secondary"
                style={{ flex: 1, fontSize: 11.5 }}
              >
                <Minus size={12} /> Intake (-1)
              </button>
              <button
                disabled={isUpdating || totalBeds === 0}
                onClick={() => handleAdjustBed('availableBeds', 1)}
                className="btn btn-secondary"
                style={{ flex: 1, fontSize: 11.5 }}
              >
                <Plus size={12} /> Discharge (+1)
              </button>
            </div>
          </div>

          {/* ICU Beds */}
          <div style={{ padding: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              <span>ICU Beds</span>
              <span
                className="num-tabular"
                style={{ color: totalIcu === 0 ? 'var(--text-muted)' : icuOccupancy > 85 ? 'var(--status-critical)' : 'var(--accent-cyan)' }}
              >
                {totalIcu > 0 ? `${availIcu} available (${100 - icuOccupancy}%)` : 'Unreported'}
              </span>
            </div>
            <div className="num-tabular" style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>
              {totalIcu > 0 ? `${totalIcu - availIcu} occupied / ${totalIcu} total` : 'ICU capacity not tagged in OpenStreetMap'}
            </div>
            <div style={{ width: '100%', height: 6, background: 'var(--bg-active)', borderRadius: 3, overflow: 'hidden' }}>
              <div
                style={{
                  width: `${icuOccupancy}%`,
                  height: '100%',
                  background: icuOccupancy > 85 ? 'var(--status-critical)' : icuOccupancy > 70 ? 'var(--status-high)' : 'var(--accent-cyan)',
                  transition: 'width 0.25s ease'
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button
                disabled={isUpdating || totalIcu === 0}
                onClick={() => handleAdjustBed('availableIcuBeds', -1)}
                className="btn btn-secondary"
                style={{ flex: 1, fontSize: 11.5 }}
              >
                <Minus size={12} /> ICU Intake (-1)
              </button>
              <button
                disabled={isUpdating || totalIcu === 0}
                onClick={() => handleAdjustBed('availableIcuBeds', 1)}
                className="btn btn-secondary"
                style={{ flex: 1, fontSize: 11.5 }}
              >
                <Plus size={12} /> ICU Discharge (+1)
              </button>
            </div>
          </div>
        </div>

        {/* Right: Contact & Directory */}
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ padding: 12, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
              Ambulance Dispatch Desk
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Phone size={13} color={selectedHospital.contactPhone ? 'var(--status-success)' : 'var(--text-muted)'} />
                <span className="font-mono" style={{ fontSize: 12.5, fontWeight: 600, color: selectedHospital.contactPhone ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                  {selectedHospital.contactPhone || 'Not listed in OSM'}
                </span>
              </div>
              {selectedHospital.contactPhone && (
                <a
                  href={`tel:${selectedHospital.contactPhone}`}
                  className="btn btn-primary"
                  style={{ fontSize: 11, padding: '4px 10px', textDecoration: 'none' }}
                >
                  Dial
                </a>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, overflowY: 'auto', maxHeight: 300 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Sector Facilities ({hospitals.length})
            </div>

            {hospitals.map((h) => {
              const isSelected = h.id === selectedHospital.id;
              const hBeds = h.totalBeds ?? 0;
              const hAvail = h.availableBeds ?? 0;
              const hasCapacity = hBeds > 0;
              const pct = hasCapacity ? Math.round(((hBeds - hAvail) / hBeds) * 100) : 0;

              return (
                <div
                  key={h.id}
                  onClick={() => setSelectedHospitalId(h.id)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    background: isSelected ? 'var(--bg-active)' : 'var(--bg-surface)',
                    border: `1px solid ${isSelected ? 'var(--accent-blue)' : 'var(--border-subtle)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{h.name}</span>
                    <span
                      className="num-tabular"
                      style={{ fontSize: 11, fontWeight: 600, color: !hasCapacity ? 'var(--text-muted)' : pct > 85 ? 'var(--status-critical)' : 'var(--status-success)' }}
                    >
                      {hasCapacity ? `${hAvail} beds` : 'Unreported'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                    <span>{h.address || 'Address unlisted'}</span>
                    <span className="num-tabular">{hasCapacity ? `${pct}% full` : 'No capacity data'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
