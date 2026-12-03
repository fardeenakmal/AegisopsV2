import React, { useState, useEffect } from 'react';
import { X, FileText, Cpu, User, RefreshCw } from 'lucide-react';
import { AuditLog } from '../types';
import { fetchAuditLogs } from '../services/api';

interface AuditLogModalProps {
  onClose: () => void;
}

export const AuditLogModal: React.FC<AuditLogModalProps> = ({ onClose }) => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const list = await fetchAuditLogs();
      setLogs(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 780 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileText size={17} color="var(--text-secondary)" />
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Operations &amp; Override Audit Log
              </h3>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                Chronological record of automated triage actions and manual operator overrides
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={loadLogs} disabled={loading} className="btn btn-secondary" style={{ fontSize: 11.5 }}>
              <RefreshCw size={12} className={loading ? 'spin-anim' : ''} />
              <span>{loading ? 'Loading...' : 'Refresh'}</span>
            </button>
            <button onClick={onClose} className="btn-icon" aria-label="Close modal">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {loading ? (
            <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              Loading audit logs...
            </div>
          ) : logs.length === 0 ? (
            <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              No audit events recorded yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {logs.map((log) => {
                const isSystem = log.actorType === 'AI_PIPELINE';
                return (
                  <div
                    key={log.id}
                    className="card"
                    style={{
                      padding: 12,
                      borderLeft: `3px solid ${isSystem ? 'var(--accent-cyan)' : 'var(--status-high)'}`
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {isSystem ? <Cpu size={13} color="var(--accent-cyan)" /> : <User size={13} color="var(--status-high)" />}
                        <span style={{ fontWeight: 600, fontSize: 12.5, color: 'var(--text-primary)' }}>{log.action}</span>
                        <span className={`badge ${isSystem ? 'badge-info' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                          {isSystem ? 'AUTOMATED' : log.actorType}
                        </span>
                      </div>
                      <span className="num-tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 4 }}>
                      Actor: <b style={{ color: 'var(--text-primary)' }}>{log.actorName || log.actorId}</b>
                      {log.modelName && (
                        <span>
                          {' '}
                          &bull; Engine: <code className="font-mono" style={{ fontSize: 11 }}>{log.modelName} (v{log.modelVersion})</code>
                        </span>
                      )}
                    </div>

                    {log.overrideReason && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--status-high)',
                          background: 'var(--status-high-bg)',
                          border: '1px solid var(--status-high-border)',
                          padding: '6px 10px',
                          borderRadius: 6,
                          marginTop: 6
                        }}
                      >
                        <b>Justification:</b> &ldquo;{log.overrideReason}&rdquo;
                      </div>
                    )}

                    {log.newValue && (
                      <div
                        className="font-mono"
                        style={{
                          fontSize: 10.5,
                          color: 'var(--text-muted)',
                          marginTop: 6,
                          background: 'var(--bg-input)',
                          border: '1px solid var(--border-subtle)',
                          padding: '6px 8px',
                          borderRadius: 6,
                          overflowX: 'auto'
                        }}
                      >
                        {JSON.stringify(log.newValue)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
