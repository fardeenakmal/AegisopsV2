import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  MapPin,
  Search,
  ArrowRight,
  Flame,
  Droplets,
  Radio,
  Zap,
  RefreshCw,
  Timer,
  Activity
} from 'lucide-react';

interface IncidentQueueProps {
  incidents: any[];
  selectedIncident: any | null;
  onSelectIncident: (incident: any) => void;
  onOpenDispatch: (incident: any) => void;
  canDispatch?: boolean;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const IncidentQueue: React.FC<IncidentQueueProps> = ({
  incidents,
  selectedIncident,
  onSelectIncident,
  onOpenDispatch,
  canDispatch = false,
  onRefresh,
  isRefreshing = false
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'CRITICAL' | 'LIFE_THREATENING' | 'FLOOD' | 'FIRE'>('ALL');
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  const getPriorityScore = (item: any): number => {
    return item.priorityScore ?? item.severityScore ?? 50.0;
  };

  const getPriorityLevel = (item: any): string => {
    return item.priorityLevel ?? item.severityLabel ?? 'MEDIUM';
  };

  const getCategory = (item: any): string => {
    if (item.category) return item.category;
    if (item.isLifeThreatening || getPriorityLevel(item) === 'CRITICAL') return 'LIFE_THREATENING';
    return 'PROPERTY_DAMAGE';
  };

  const filteredIncidents = incidents.filter((inc) => {
    const level = getPriorityLevel(inc);
    const cat = getCategory(inc);
    const type = inc.incidentType ?? inc.type ?? 'OTHER';

    if (selectedFilter === 'CRITICAL' && level !== 'CRITICAL') return false;
    if (selectedFilter === 'LIFE_THREATENING' && cat !== 'LIFE_THREATENING') return false;
    if (selectedFilter === 'FLOOD' && type !== 'FLOOD') return false;
    if (selectedFilter === 'FIRE' && type !== 'FIRE') return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const title = (inc.title || '').toLowerCase();
      const addr = (inc.address || inc.reportedAddress || '').toLowerCase();
      const code = (inc.trackingCode || inc.trackingId || '').toLowerCase();
      return title.includes(q) || addr.includes(q) || code.includes(q);
    }
    return true;
  });

  const getIncidentIcon = (type: string) => {
    switch ((type || '').toUpperCase()) {
      case 'EARTHQUAKE':
        return <Zap size={13} color="var(--status-high)" />;
      case 'FLOOD':
      case 'URBAN_INUNDATION':
        return <Droplets size={13} color="var(--accent-cyan)" />;
      case 'FIRE':
        return <Flame size={13} color="var(--status-critical)" />;
      case 'CYCLONE':
        return <Radio size={13} color="var(--status-high)" />;
      default:
        return <AlertTriangle size={13} color="var(--status-critical)" />;
    }
  };

  const calculateSlaStatus = (item: any) => {
    const targetMins = item.slaTargetMinutes || (getPriorityLevel(item) === 'CRITICAL' ? 10 : 20);
    const reportedAt = item.reportedAt || item.createdAt || new Date().toISOString();
    const reportedTime = new Date(reportedAt).getTime();
    const elapsedMins = (currentTime - reportedTime) / (1000 * 60);
    const remainingMins = Math.round(targetMins - elapsedMins);
    const isBreached = remainingMins < 0;
    const absRemaining = Math.abs(remainingMins);

    return {
      targetMins,
      isBreached,
      text: isBreached ? `Breached +${absRemaining}m` : `${absRemaining}m left`
    };
  };

  const getSourceTag = (inc: any): string => {
    const channel = inc.reports?.[0]?.submissionChannel || inc.submissionChannel || inc.source;
    const zoneId = inc.zoneId || '';
    const title = (inc.title || '').toLowerCase();
    const tracking = (inc.trackingCode || '').toLowerCase();

    if (channel === 'PWA' || channel === 'WEB' || channel === 'MOBILE_PWA' || channel === 'VOICE_PWA') return 'Citizen App';
    if (channel === 'API' || tracking.includes('nasa') || title.includes('nasa')) return 'NASA EONET';
    if (tracking.includes('usgs') || title.includes('usgs') || inc.incidentType === 'EARTHQUAKE' || inc.type === 'EARTHQUAKE') return 'USGS Seismic';
    if (zoneId.includes('mum')) return 'BMC 1916';
    if (zoneId.includes('dl') || zoneId.includes('ncr')) return 'DDMA 1077';
    if (zoneId.includes('blr') || zoneId.includes('ka')) return 'BBMP 1533';
    return '112 Helpline';
  };

  return (
    <div
      className="panel"
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '10px 14px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          background: 'var(--bg-surface)',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
            Incident Queue
          </span>
          <span className="gh-counter">{filteredIncidents.length}</span>
        </div>

        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="btn btn-secondary"
            style={{ padding: '4px 9px', fontSize: 11.5, height: 28, flexShrink: 0 }}
            title="Refresh queue"
          >
            <RefreshCw size={12} className={isRefreshing ? 'spin-anim' : ''} />
            <span>{isRefreshing ? 'Syncing' : 'Refresh'}</span>
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div
        style={{
          padding: '8px 12px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          flexShrink: 0
        }}
      >
        <div style={{ position: 'relative' }}>
          <Search
            size={13}
            color="var(--text-muted)"
            style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            type="text"
            placeholder="Search by tracking ID, area, or title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-input"
            style={{ paddingLeft: 30, fontSize: 12, height: 32 }}
          />
        </div>

        <div className="segmented-control touch-scroll-x" style={{ width: '100%' }}>
          {[
            { id: 'ALL', label: 'All', count: incidents.length },
            { id: 'CRITICAL', label: 'Critical', count: incidents.filter((i) => getPriorityLevel(i) === 'CRITICAL').length },
            { id: 'LIFE_THREATENING', label: 'Life-Saving', count: incidents.filter((i) => getCategory(i) === 'LIFE_THREATENING').length },
            { id: 'FLOOD', label: 'Flood', count: incidents.filter((i) => (i.incidentType || i.type) === 'FLOOD').length },
            { id: 'FIRE', label: 'Fire', count: incidents.filter((i) => (i.incidentType || i.type) === 'FIRE').length }
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setSelectedFilter(f.id as any)}
              className={`segmented-btn ${selectedFilter === f.id ? 'active' : ''}`}
              style={{ flex: '1 0 auto', padding: '5px 8px', fontSize: 11 }}
            >
              <span>{f.label}</span>
              <span className="num-tabular" style={{ opacity: 0.7, fontSize: 10 }}>
                {f.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Incident List */}
      <div
        role="region"
        aria-label="Active Emergency Requests Queue"
        aria-live="polite"
        style={{ flex: 1, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}
      >
        {filteredIncidents.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)' }}>
            <Activity size={20} style={{ margin: '0 auto 8px', opacity: 0.45 }} />
            <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)' }}>No incidents match filters</div>
            <div style={{ fontSize: 11, marginTop: 3 }}>Active requests will appear here as they are reported.</div>
          </div>
        ) : (
          filteredIncidents.map((inc) => {
            const isSelected = selectedIncident?.id === inc.id;
            const level = getPriorityLevel(inc);
            const score = getPriorityScore(inc);
            const cat = getCategory(inc);
            const isCritical = level === 'CRITICAL';
            const isLifeThreat = cat === 'LIFE_THREATENING';
            const type = inc.incidentType ?? inc.type ?? 'OTHER';
            const sla = calculateSlaStatus(inc);
            const sourceTag = getSourceTag(inc);

            const stripeColor = isSelected
              ? 'var(--accent-blue)'
              : isCritical || isLifeThreat
              ? 'var(--status-critical)'
              : level === 'HIGH'
              ? 'var(--status-high)'
              : 'var(--status-medium)';

            return (
              <div
                key={inc.id}
                onClick={() => onSelectIncident(inc)}
                className={`incident-card ${isSelected ? 'selected' : ''}`}
                style={{
                  padding: '10px 12px 10px 14px',
                  cursor: 'pointer'
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 3,
                    background: stripeColor
                  }}
                />

                {/* Top Meta Row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' }}>
                    {getIncidentIcon(type)}
                    <span className="num-tabular font-mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
                      #{inc.trackingCode || inc.trackingId || inc.id.substring(0, 10)}
                    </span>
                    <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>· {sourceTag}</span>
                  </div>

                  <span
                    className={`badge ${
                      isCritical ? 'badge-critical' : level === 'HIGH' ? 'badge-high' : 'badge-medium'
                    }`}
                    style={{ fontSize: 10 }}
                  >
                    {level} · {score.toFixed(0)}
                  </span>
                </div>

                {/* Title */}
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    lineHeight: 1.35,
                    marginBottom: 5,
                    wordBreak: 'break-word'
                  }}
                >
                  {inc.title}
                </div>

                {/* Location */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  <MapPin size={12} color="var(--text-muted)" />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>
                    {inc.address || inc.reportedAddress}
                  </span>
                </div>

                {/* Footer */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: 7,
                    borderTop: '1px solid var(--border-subtle)',
                    fontSize: 11
                  }}
                >
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      color: sla.isBreached ? 'var(--status-critical)' : 'var(--text-muted)',
                      fontWeight: sla.isBreached ? 600 : 500
                    }}
                    title={`Target SLA: ${sla.targetMins} minutes`}
                  >
                    <Timer size={12} />
                    <span className="num-tabular">{sla.text}</span>
                    {isLifeThreat && (
                      <span style={{ color: 'var(--status-critical)', fontWeight: 600, marginLeft: 4 }}>
                        · Life-Saving
                      </span>
                    )}
                  </div>

                  {canDispatch ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenDispatch(inc);
                      }}
                      className="btn btn-primary"
                      style={{ padding: '3px 9px', fontSize: 11, height: 26 }}
                    >
                      <span>Dispatch</span>
                      <ArrowRight size={11} />
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectIncident(inc);
                      }}
                      className="btn btn-secondary"
                      style={{ padding: '3px 9px', fontSize: 11, height: 26 }}
                    >
                      <span>Details</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
