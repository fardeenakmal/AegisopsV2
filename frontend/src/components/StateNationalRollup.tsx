import React, { useState, useEffect } from 'react';
import { Globe, CheckCircle2, RefreshCw, Truck, ArrowRight } from 'lucide-react';
import { fetchNationalRollup, approveCrossJurisdictionRequest } from '../services/api';
import { NationalRollup } from '../types';

export const StateNationalRollup: React.FC = () => {
  const [nationalData, setNationalData] = useState<NationalRollup | null>(null);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchNationalRollup();
      setNationalData(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveRequest = async (id: string) => {
    setApprovingId(id);
    try {
      await approveCrossJurisdictionRequest(id);
      loadData();
    } finally {
      setApprovingId(null);
    }
  };

  const formatPopulation = (pop?: number) => {
    if (!pop || pop <= 0) return '0';
    if (pop >= 1_000_000_000) return `${(pop / 1_000_000_000).toFixed(2)}B`;
    if (pop >= 1_000_000) return `${(pop / 1_000_000).toFixed(1)}M`;
    return pop.toLocaleString();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 0 24px', maxWidth: 1180, width: '100%', margin: '0 auto' }}>
      {/* Header */}
      <div
        className="card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Globe size={17} color="var(--text-secondary)" />
          <div>
            <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
              NDMA National Command Rollup
            </h2>
            <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
              Multi-hazard risk index and inter-state SDMA mutual aid coordination
            </p>
          </div>
        </div>

        <button onClick={loadData} disabled={loading} className="btn btn-secondary" style={{ fontSize: 11.5 }}>
          <RefreshCw size={12} className={loading ? 'spin-anim' : ''} />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
            National Risk Index
          </div>
          <div className="num-tabular" style={{ fontSize: 20, fontWeight: 700, color: 'var(--status-high)', marginTop: 4 }}>
            {nationalData?.nationalRiskIndex ?? 0} / 100
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>Composite score</div>
        </div>

        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
            Active Incidents
          </div>
          <div className="num-tabular" style={{ fontSize: 20, fontWeight: 700, color: 'var(--status-critical)', marginTop: 4 }}>
            {nationalData?.totalActiveIncidents ?? 0}
          </div>
          <div style={{ fontSize: 11, color: 'var(--status-critical)', marginTop: 2 }}>
            {nationalData?.criticalZonesCount ?? 0} critical sectors
          </div>
        </div>

        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
            Deployed Fleet
          </div>
          <div className="num-tabular" style={{ fontSize: 20, fontWeight: 700, color: 'var(--status-success)', marginTop: 4 }}>
            {nationalData?.deployedFleetCount ?? 0}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>NDRF &amp; SDRF units</div>
        </div>

        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
            Covered Population
          </div>
          <div className="num-tabular" style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
            {formatPopulation(nationalData?.totalCoveredPopulation)}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>Registered jurisdictions</div>
        </div>
      </div>

      {/* Mutual Aid Requests */}
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Truck size={15} color="var(--text-secondary)" />
            <h3 style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
              Inter-State Mutual Aid Requests
            </h3>
          </div>
          <span className="badge badge-warning">
            {nationalData?.crossJurisdictionRequests?.filter((r: any) => r.status === 'PENDING_APPROVAL').length || 0} Pending
          </span>
        </div>

        {!nationalData?.crossJurisdictionRequests || nationalData.crossJurisdictionRequests.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
            No active mutual aid requests.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 10 }}>
            {nationalData.crossJurisdictionRequests.map((req: any) => {
              const isPending = req.status === 'PENDING_APPROVAL';
              const isApproved = req.status === 'APPROVED' || req.status === 'DISPATCHED';
              const isCrit = req.urgency === 'CRITICAL';

              return (
                <div
                  key={req.id}
                  style={{
                    background: 'var(--bg-surface)',
                    border: `1px solid ${isPending ? 'var(--status-high-border)' : 'var(--border-subtle)'}`,
                    borderRadius: 6,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="font-mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
                          {req.id}
                        </span>
                        <span className={`badge ${isCrit ? 'badge-critical' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                          {req.urgency}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--status-high)', fontWeight: 500, marginTop: 2 }}>
                        {req.hazardType}
                      </div>
                    </div>

                    <span className={`badge ${isApproved ? 'badge-success' : isPending ? 'badge-warning' : 'badge-secondary'}`} style={{ fontSize: 10 }}>
                      {req.status}
                    </span>
                  </div>

                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{req.sourceJurisdiction}</span>
                    <ArrowRight size={12} color="var(--text-muted)" />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{req.targetJurisdiction}</span>
                  </div>

                  <div style={{ background: 'var(--bg-input)', padding: '8px 10px', borderRadius: 6, fontSize: 11.5, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Requested</div>
                    <div style={{ color: 'var(--text-primary)', fontWeight: 600, marginTop: 2 }}>{req.requestedResource}</div>
                    {req.approvalNotes && (
                      <div style={{ fontSize: 10.5, color: 'var(--status-success)', marginTop: 4 }}>
                        {req.approvalNotes} ({req.approvedBy})
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
                    <span className="num-tabular" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      {new Date(req.requestedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>

                    {isPending ? (
                      <button
                        onClick={() => handleApproveRequest(req.id)}
                        disabled={approvingId === req.id}
                        className="btn btn-primary"
                        style={{ fontSize: 11, padding: '4px 10px' }}
                      >
                        <CheckCircle2 size={12} />
                        <span>{approvingId === req.id ? 'Approving...' : 'Approve'}</span>
                      </button>
                    ) : (
                      <span style={{ fontSize: 11, color: 'var(--status-success)', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 500 }}>
                        <CheckCircle2 size={12} /> Mobilized
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* State Readiness Table */}
      <div className="card" style={{ padding: 16 }}>
        <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 10px' }}>
          State SDMA Readiness ({nationalData?.states?.length ?? 0} Sectors)
        </h3>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px 10px', fontSize: 11, fontWeight: 600 }}>Jurisdiction</th>
                <th style={{ padding: '8px 10px', fontSize: 11, fontWeight: 600 }}>Active Incidents</th>
                <th style={{ padding: '8px 10px', fontSize: 11, fontWeight: 600 }}>Risk Index</th>
                <th style={{ padding: '8px 10px', fontSize: 11, fontWeight: 600 }}>Level</th>
              </tr>
            </thead>
            <tbody>
              {nationalData?.states?.map((s) => {
                const isCritical = s.severity === 'CRITICAL';
                const isHigh = s.severity === 'HIGH';
                const formatPopulation = (pop?: number) => {
    if (!pop || pop <= 0) return '0';
    if (pop >= 1_000_000_000) return `${(pop / 1_000_000_000).toFixed(2)}B`;
    if (pop >= 1_000_000) return `${(pop / 1_000_000).toFixed(1)}M`;
    return pop.toLocaleString();
  };

  return (
                  <tr key={s.stateId} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                    <td style={{ padding: '10px' }}>
                      <div style={{ fontWeight: 600 }}>{s.stateName}</div>
                      <div className="font-mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>{s.stateId}</div>
                    </td>
                    <td className="num-tabular" style={{ padding: '10px' }}>
                      <span className={`badge ${s.activeIncidents > 0 ? (isCritical ? 'badge-critical' : 'badge-warning') : 'badge-secondary'}`}>
                        {s.activeIncidents} Active
                      </span>
                    </td>
                    <td className="num-tabular" style={{ padding: '10px', fontWeight: 600, color: isCritical ? 'var(--status-critical)' : isHigh ? 'var(--status-high)' : 'var(--status-success)' }}>
                      {s.riskIndex.toFixed(1)} / 100
                    </td>
                    <td style={{ padding: '10px' }}>
                      <span className={`badge ${isCritical ? 'badge-critical' : isHigh ? 'badge-warning' : 'badge-info'}`}>
                        {s.severity}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
