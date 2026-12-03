import React, { useState } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  Truck,
  XCircle,
  MapPin,
  ShieldCheck,
  Radio,
  X,
  AlertCircle
} from 'lucide-react';
import { trackReportStatus } from '../services/api';

interface ReportTrackerCardProps {
  initialTrackingCode?: string;
}

const STAGE_STEPS = [
  { key: 'PENDING', label: 'Reported' },
  { key: 'REVIEWED', label: 'Triaged' },
  { key: 'ONGOING', label: 'Ongoing' },
  { key: 'COMPLETED', label: 'Completed' }
];

export const ReportTrackerCard: React.FC<ReportTrackerCardProps> = ({ initialTrackingCode = '' }) => {
  const [trackingCode, setTrackingCode] = useState(initialTrackingCode);
  const [trackingResult, setTrackingResult] = useState<any>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTrackReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackingError(null);
    setTrackingResult(null);
    const code = trackingCode.trim().toUpperCase();
    if (!code) return;
    setLoading(true);
    try {
      const res = await trackReportStatus(code);
      setTrackingResult(res);
    } catch {
      setTrackingError(`No emergency report found for "${code}". Verify your tracking ID.`);
    } finally {
      setLoading(false);
    }
  };

  const renderStageBadge = (stageKey?: string) => {
    switch (stageKey) {
      case 'COMPLETED':
        return <span className="badge badge-success" style={{ fontSize: 10 }}>COMPLETED</span>;
      case 'ONGOING':
        return <span className="badge badge-info" style={{ fontSize: 10 }}>ONGOING</span>;
      case 'REVIEWED':
        return <span className="badge badge-warning" style={{ fontSize: 10 }}>UNDER REVIEW</span>;
      case 'CANCELLED':
        return <span className="badge badge-critical" style={{ fontSize: 10 }}>CANCELLED</span>;
      default:
        return <span className="badge badge-warning" style={{ fontSize: 10 }}>PENDING</span>;
    }
  };

  const getStepIndex = (stageKey?: string) => {
    const idx = STAGE_STEPS.findIndex((s) => s.key === stageKey);
    return idx >= 0 ? idx : 0;
  };

  const inc = trackingResult?.incident;
  const stageKey = trackingResult?.stageKey || 'PENDING';
  const isCancelled = stageKey === 'CANCELLED';
  const currentStepIdx = getStepIndex(stageKey);
  const assignedUnits: any[] = trackingResult?.assignedUnits || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <form onSubmit={handleTrackReport} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Tracking ID (e.g. REQ-IND-4769)"
          value={trackingCode}
          onChange={(e) => setTrackingCode(e.target.value)}
          className="form-input font-mono"
          style={{ flex: '1 1 180px', fontSize: 12.5, minHeight: 38 }}
        />
        <button
          type="submit"
          disabled={loading || !trackingCode.trim()}
          className="btn btn-primary"
          style={{ fontSize: 12, padding: '0 14px', minHeight: 38, flexShrink: 0 }}
        >
          <Search size={13} />
          <span>{loading ? 'Checking...' : 'Track Status'}</span>
        </button>
      </form>

      {trackingError && (
        <div
          style={{
            padding: '8px 10px',
            borderRadius: 6,
            background: 'var(--status-critical-bg)',
            border: '1px solid var(--status-critical-border)',
            color: 'var(--status-critical)',
            fontSize: 11.5,
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          <AlertCircle size={13} />
          <span>{trackingError}</span>
        </div>
      )}

      {trackingResult && inc && (
        <div
          className="card"
          style={{
            padding: 12,
            background: 'var(--bg-surface)',
            border: `1px solid ${
              isCancelled
                ? 'var(--status-critical-border)'
                : stageKey === 'COMPLETED'
                ? 'var(--tiranga-green-border)'
                : 'var(--border-default)'
            }`,
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          {/* Header Status Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="font-mono" style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--accent-cyan)' }}>
                {trackingResult.report?.trackingId || inc.trackingCode}
              </span>
              {renderStageBadge(stageKey)}
            </div>
            <span className="badge badge-secondary" style={{ fontSize: 9.5 }}>
              Verification: {trackingResult.verificationStatus || 'PENDING_REVIEW'}
            </span>
          </div>

          {/* Human Stage Description */}
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
            {trackingResult.stageLabel || trackingResult.incidentStatus}
          </div>

          {/* 4-Step Operational Lifecycle Stepper */}
          {!isCancelled ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ width: '100%', height: 6, background: 'var(--bg-active)', borderRadius: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${trackingResult.progressPercent ?? 25}%`,
                    height: '100%',
                    background:
                      stageKey === 'COMPLETED'
                        ? 'var(--tiranga-green)'
                        : stageKey === 'ONGOING'
                        ? 'var(--accent-blue)'
                        : 'var(--tiranga-saffron-dark)',
                    transition: 'width 0.3s ease'
                  }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, fontSize: 10 }}>
                {STAGE_STEPS.map((st, idx) => {
                  const reached = idx <= currentStepIdx;
                  return (
                    <div
                      key={st.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: idx === 0 ? 'flex-start' : idx === 3 ? 'flex-end' : 'center',
                        gap: 4,
                        color: reached ? 'var(--text-primary)' : 'var(--text-muted)',
                        fontWeight: reached ? 600 : 400
                      }}
                    >
                      {reached ? (
                        <CheckCircle2 size={11} color={stageKey === 'COMPLETED' ? 'var(--tiranga-green)' : 'var(--accent-cyan)'} />
                      ) : (
                        <Clock size={11} />
                      )}
                      <span>{st.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--status-critical)' }}>
              <XCircle size={13} />
              <span>This emergency ticket has been closed / cancelled by control room review.</span>
            </div>
          )}

          {/* Metadata Summary */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
              gap: 6,
              fontSize: 11,
              paddingTop: 6,
              borderTop: '1px solid var(--border-subtle)'
            }}
          >
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>INCIDENT</div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{inc.title}</div>
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>LOCATION</div>
              <div style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                <MapPin size={10} />
                <span>{inc.address}</span>
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>PRIORITY &amp; SLA</div>
              <div className="num-tabular" style={{ fontWeight: 600 }}>
                {trackingResult.priorityLevel} • {trackingResult.etaMinutes || inc.slaTargetMinutes} min target
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>TIMESTAMPS</div>
              <div className="num-tabular" style={{ color: 'var(--text-secondary)', fontSize: 10.5 }}>
                Reported: {trackingResult.reportedAt ? new Date(trackingResult.reportedAt).toLocaleString() : '—'}
                {trackingResult.resolvedAt && (
                  <div style={{ color: 'var(--tiranga-green)', fontWeight: 600 }}>
                    Completed: {new Date(trackingResult.resolvedAt).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Dispatched Fleet Units (if Ongoing / Completed) */}
          {assignedUnits.length > 0 && (
            <div style={{ paddingTop: 6, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 5 }}>
                <Truck size={11} color="var(--accent-cyan)" /> Assigned Response Unit(s)
              </div>
              {assignedUnits.map((u, idx) => (
                <div key={idx} style={{ padding: '6px 8px', background: 'var(--bg-subtle)', borderRadius: 5, fontSize: 11, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
                  <span>
                    <b>{u.teamCallSign || u.teamType}</b> ({u.status})
                  </span>
                  <span className="num-tabular" style={{ color: 'var(--text-muted)' }}>
                    {u.estimatedArrivalMinutes ? `ETA ~${u.estimatedArrivalMinutes}m` : ''}{' '}
                    {u.contactRadio ? `• Radio ${u.contactRadio}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Verification / Admin Action Notes */}
          {trackingResult.verificationNotes && (
            <div
              style={{
                padding: '6px 8px',
                background: 'var(--bg-subtle)',
                borderLeft: '2px solid var(--accent-cyan)',
                borderRadius: 4,
                fontSize: 11,
                color: 'var(--text-secondary)',
                display: 'flex',
                flexDirection: 'column',
                gap: 2
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600, color: 'var(--text-primary)' }}>
                <ShieldCheck size={11} color="var(--accent-cyan)" />
                <span>Control Room Note {trackingResult.verifiedBy ? `(${trackingResult.verifiedBy})` : ''}</span>
              </div>
              <div>{trackingResult.verificationNotes}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const TrackReportModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 620 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Radio size={16} color="var(--tiranga-saffron-dark)" />
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>
                Track Emergency Incident Status
              </h3>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                Live status across Pending Review, Ongoing Dispatch, and Completed resolution
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <ReportTrackerCard />
        </div>
      </div>
    </div>
  );
};
