import React, { useState, useEffect } from 'react';
import {
  X,
  Activity,
  RefreshCw,
  ExternalLink,
  Server,
  Database,
  Clock,
  Shield,
  Zap,
  Globe,
  Navigation,
  Cpu,
  AlertCircle
} from 'lucide-react';

interface MetricsHealthModalProps {
  onClose: () => void;
}

interface ApiHealthItem {
  id: string;
  name: string;
  provider: string;
  type: string;
  endpoint: string;
  status: 'OPERATIONAL' | 'DEGRADED' | string;
  httpStatus: number;
  latencyMs: number;
  error?: string;
  lastChecked: string;
}

export const MetricsHealthModal: React.FC<MetricsHealthModalProps> = ({ onClose }) => {
  const [healthData, setHealthData] = useState<any>(null);
  const [metricsText, setMetricsText] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState(false);
  const [activeTab, setActiveTab] = useState<'apis' | 'prometheus'>('apis');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    loadHealthAndMetrics();
  }, []);

  const loadHealthAndMetrics = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const baseUrl = (import.meta as any).env?.VITE_API_URL
        ? (import.meta as any).env.VITE_API_URL.replace(/\/$/, '')
        : '';

      const [sysRes, promRes] = await Promise.all([
        fetch(`${baseUrl}/api/system/health`),
        fetch(`${baseUrl}/api/metrics`).catch(() => null)
      ]);

      if (sysRes.ok) {
        const sysData = await sysRes.json();
        setHealthData(sysData);
      } else {
        setErrorMsg(`System health endpoint returned HTTP ${sysRes.status}`);
        setHealthData(null);
      }

      if (promRes && promRes.ok) {
        const pText = await promRes.text();
        setMetricsText(pText);
      } else {
        setMetricsText('');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Unable to reach backend health endpoint');
      setHealthData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleRunDiagnostics = async () => {
    setProbing(true);
    try {
      await loadHealthAndMetrics();
    } finally {
      setProbing(false);
    }
  };

  const getServiceIcon = (type: string) => {
    switch (type) {
      case 'METEOROLOGICAL':
        return <Globe size={14} color="var(--accent-cyan)" />;
      case 'HYDROLOGICAL':
        return <Zap size={14} color="var(--accent-blue)" />;
      case 'CIVIL_DEFENSE':
        return <Shield size={14} color="var(--tiranga-saffron)" />;
      case 'SEISMIC':
        return <Activity size={14} color="var(--status-high)" />;
      case 'GEOCODING':
        return <Navigation size={14} color="var(--status-success)" />;
      case 'INFRASTRUCTURE':
        return <Server size={14} color="var(--text-secondary)" />;
      case 'ROUTING':
        return <Clock size={14} color="var(--accent-blue)" />;
      default:
        return <Database size={14} color="var(--status-success)" />;
    }
  };

  const apis: ApiHealthItem[] = healthData?.apis || [];
  const operationalCount = healthData?.operationalCount ?? apis.filter((a) => a.status === 'OPERATIONAL').length;

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 840 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Activity size={17} color={healthData?.overallStatus === 'HEALTHY' ? 'var(--status-success)' : 'var(--status-high)'} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                  System Health &amp; Live Probes
                </h3>
                {healthData && (
                  <span className={`badge ${operationalCount === apis.length ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: 10 }}>
                    {operationalCount}/{apis.length} Online
                  </span>
                )}
              </div>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                Live HTTP/DB probe results and runtime metrics
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={handleRunDiagnostics} disabled={probing || loading} className="btn btn-secondary" style={{ fontSize: 11.5 }}>
              <RefreshCw size={12} className={probing || loading ? 'spin-anim' : ''} />
              <span>{probing || loading ? 'Probing...' : 'Probe Now'}</span>
            </button>
            <button onClick={onClose} className="btn-icon" aria-label="Close modal">
              <X size={16} />
            </button>
          </div>
        </div>

        <div style={{ padding: '8px 18px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)', display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            onClick={() => setActiveTab('apis')}
            className={`btn ${activeTab === 'apis' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: 11.5, padding: '5px 10px' }}
          >
            Live Probes ({apis.length})
          </button>
          <button
            onClick={() => setActiveTab('prometheus')}
            className={`btn ${activeTab === 'prometheus' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: 11.5, padding: '5px 10px' }}
          >
            Metrics Stream
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              <RefreshCw size={20} className="spin-anim" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontSize: 12.5 }}>Running live probes against external APIs and database...</div>
            </div>
          ) : errorMsg ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--status-critical)' }}>
              <AlertCircle size={24} style={{ margin: '0 auto 8px' }} />
              <div style={{ fontSize: 13, fontWeight: 600 }}>{errorMsg}</div>
            </div>
          ) : activeTab === 'apis' ? (
            <>
              <div className="grid-responsive-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                <div className="card" style={{ padding: 12 }}>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Status</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                    <span className={`pulse-dot ${healthData?.overallStatus === 'HEALTHY' ? 'green' : 'saffron'}`} />
                    <span style={{ fontSize: 14, fontWeight: 600, color: healthData?.overallStatus === 'HEALTHY' ? 'var(--status-success)' : 'var(--status-high)' }}>
                      {healthData?.overallStatus || 'UNKNOWN'}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {operationalCount} of {apis.length} endpoints responding
                  </div>
                </div>

                <div className="card" style={{ padding: 12 }}>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Avg Probe Latency</div>
                  <div className="num-tabular" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
                    {healthData?.averageLatencyMs ?? 0} ms
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    Total probe: {healthData?.probeDurationMs ?? 0} ms
                  </div>
                </div>

                <div className="card" style={{ padding: 12 }}>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Last Checked</div>
                  <div className="num-tabular" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginTop: 6 }}>
                    {healthData?.timestamp ? new Date(healthData.timestamp).toLocaleTimeString() : '—'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Real-time probe</div>
                </div>
              </div>

              <div className="grid-responsive-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {apis.map((api) => {
                  const isOk = api.status === 'OPERATIONAL';
                  return (
                    <div key={api.id} className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {getServiceIcon(api.type)}
                          <div>
                            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>{api.name}</div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{api.provider}</div>
                          </div>
                        </div>

                        <span className={`badge ${isOk ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                          {api.status}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--border-subtle)', fontSize: 10.5 }}>
                        <span className="num-tabular" style={{ color: 'var(--text-muted)' }}>
                          {api.latencyMs} ms &bull; HTTP {api.httpStatus || 'ERR'}
                        </span>
                        {api.endpoint && api.endpoint.startsWith('http') && (
                          <a
                            href={api.endpoint}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent-cyan)', textDecoration: 'none', fontWeight: 500 }}
                          >
                            <span>Endpoint</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <h4 style={{ fontSize: 11.5, textTransform: 'uppercase', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, margin: 0 }}>
                  <Cpu size={13} /> Runtime Metrics (/api/metrics)
                </h4>
                <a
                  href="/api/metrics"
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: 11, color: 'var(--accent-cyan)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <span>Open Raw</span>
                  <ExternalLink size={11} />
                </a>
              </div>
              <pre
                className="font-mono"
                style={{
                  background: 'var(--bg-input)',
                  padding: 12,
                  borderRadius: 6,
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                  overflowX: 'auto',
                  border: '1px solid var(--border-subtle)',
                  lineHeight: 1.5,
                  maxHeight: 360
                }}
              >
                {metricsText || 'Metrics stream unavailable.'}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
