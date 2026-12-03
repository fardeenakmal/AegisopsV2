import React, { useState, useEffect } from 'react';
import { X, Bell, Volume2, VolumeX, CheckCircle } from 'lucide-react';
import { DataProvenanceBadge } from './DataProvenanceBadge';
import { soundAlertService, AudioPreferences, SOUND_PROFILES, EmergencySoundProfile } from '../services/soundAlertService';

export interface AlertItem {
  id: string;
  zoneId: string;
  riskType: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | string;
  riskScore: number;
  title: string;
  summary: string;
  sourceFeed: string;
  isLive: boolean;
  dataDisclaimer?: string;
  createdAt: string;
  read?: boolean;
}

interface AlertCenterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  alerts: AlertItem[];
  onSelectAlert?: (alert: AlertItem) => void;
}

export const AlertCenterDrawer: React.FC<AlertCenterDrawerProps> = ({
  isOpen,
  onClose,
  alerts,
  onSelectAlert
}) => {
  const [readAlertIds, setReadAlertIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('aegisops_read_alerts');
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set();
  });

  const [audioPrefs, setAudioPrefs] = useState<AudioPreferences>(() => soundAlertService.getPreferences());
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');

  useEffect(() => {
    try {
      localStorage.setItem('aegisops_read_alerts', JSON.stringify(Array.from(readAlertIds)));
    } catch {}
  }, [readAlertIds]);

  if (!isOpen) return null;

  const markAllRead = () => {
    setReadAlertIds(new Set(alerts.map((a) => a.id)));
  };

  const markRead = (id: string) => {
    setReadAlertIds((prev) => new Set(prev).add(id));
  };

  const handleToggleMute = () => {
    soundAlertService.setMuted(!audioPrefs.isMuted);
    setAudioPrefs(soundAlertService.getPreferences());
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    soundAlertService.setVolume(parseFloat(e.target.value));
    setAudioPrefs(soundAlertService.getPreferences());
  };

  const filtered = alerts.filter((a) => {
    if (severityFilter === 'CRITICAL' && a.severity !== 'CRITICAL') return false;
    if (severityFilter === 'HIGH' && a.severity !== 'HIGH') return false;
    if (severityFilter === 'UNREAD' && readAlertIds.has(a.id)) return false;
    return true;
  });

  const unreadCount = alerts.filter((a) => !readAlertIds.has(a.id)).length;

  return (
    <>
      <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 2140 }} />
      <div role="dialog" aria-label="Alert Center" aria-modal="true" className="alert-drawer">
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={16} color="var(--tiranga-saffron)" />
            <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>
              Alert Center
            </h2>
            {unreadCount > 0 && (
              <span className="badge badge-critical" style={{ fontSize: 10 }}>
                {unreadCount}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button onClick={markAllRead} className="btn btn-ghost" style={{ fontSize: 11.5, padding: '4px 8px' }}>
              Mark all read
            </button>
            <button onClick={onClose} aria-label="Close Alert Center" className="btn-icon">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Audio Bar & Sound Profile Deck */}
        <div
          style={{
            padding: '10px 16px',
            background: 'var(--bg-subtle)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            fontSize: 11.5
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                onClick={handleToggleMute}
                className="btn btn-secondary"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  color: audioPrefs.isMuted ? 'var(--status-critical)' : 'var(--status-success)'
                }}
              >
                {audioPrefs.isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                <span>{audioPrefs.isMuted ? 'Muted' : 'Sound On'}</span>
              </button>
              <button
                onClick={() => soundAlertService.playAlertChime('CRITICAL')}
                className="btn btn-secondary"
                style={{ padding: '3px 8px', fontSize: 11 }}
              >
                Test Siren
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Vol</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={audioPrefs.isMuted ? 0 : audioPrefs.volume}
                onChange={handleVolumeChange}
                disabled={audioPrefs.isMuted}
                style={{ width: 68, accentColor: 'var(--accent-blue)', cursor: 'pointer' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <select
              value={audioPrefs.criticalProfile}
              onChange={(e) => {
                const profile = e.target.value as EmergencySoundProfile;
                soundAlertService.setCriticalProfile(profile);
                setAudioPrefs(soundAlertService.getPreferences());
                soundAlertService.playAlarmProfile(profile);
              }}
              className="form-select"
              style={{ flex: 1, fontSize: 11, height: 28, padding: '2px 8px' }}
              aria-label="Emergency Alarm Tone"
            >
              {SOUND_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} — {p.description}
                </option>
              ))}
            </select>
            <button
              onClick={() => soundAlertService.playAlarmProfile(audioPrefs.criticalProfile)}
              className="btn btn-secondary"
              style={{ padding: '3px 8px', fontSize: 11 }}
              title="Preview selected emergency alarm profile"
            >
              Play
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div className="segmented-control" style={{ width: '100%' }}>
            {['ALL', 'UNREAD', 'CRITICAL', 'HIGH'].map((tab) => (
              <button
                key={tab}
                onClick={() => setSeverityFilter(tab)}
                className={`segmented-btn ${severityFilter === tab ? 'active' : ''}`}
                style={{ flex: 1, fontSize: 10.5, padding: '4px 6px' }}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Alert Feed */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)' }}>
              <CheckCircle size={26} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
              <div style={{ fontSize: 13, fontWeight: 500 }}>No alerts match filter</div>
            </div>
          ) : (
            filtered.map((alert) => {
              const isRead = readAlertIds.has(alert.id);
              const isCrit = alert.severity === 'CRITICAL';
              return (
                <div
                  key={alert.id}
                  onClick={() => {
                    markRead(alert.id);
                    if (onSelectAlert) onSelectAlert(alert);
                  }}
                  className="card"
                  style={{
                    padding: 12,
                    background: isRead ? 'var(--bg-surface)' : 'var(--bg-card)',
                    borderColor: isCrit && !isRead ? 'var(--status-critical-border)' : 'var(--border-subtle)',
                    cursor: 'pointer',
                    position: 'relative'
                  }}
                >
                  {!isRead && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 10,
                        right: 10,
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: isCrit ? 'var(--status-critical)' : 'var(--accent-blue)'
                      }}
                    />
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                    <span className={`badge ${isCrit ? 'badge-critical' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                      {alert.severity}
                    </span>
                    <DataProvenanceBadge source={alert.sourceFeed} isLive={alert.isLive} disclaimer={alert.dataDisclaimer} />
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4, lineHeight: 1.35 }}>
                    {alert.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{alert.summary}</div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
};
