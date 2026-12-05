import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  ScanSearch,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Camera,
  Video,
  ExternalLink,
  RefreshCw,
  Users,
  Truck,
  FileText,
  Upload,
  Search,
  Volume2,
  X,
  Crosshair,
  Trash2,
  UserCheck
} from 'lucide-react';
import { Incident, MediaForensicReport, Resource } from '../types';
import { ProfilePanel } from './ProfilePanel';
import {
  fetchAdminOverview,
  fetchAdminRequests,
  verifyAdminIncident,
  updateAdminIncidentStatus,
  deleteAdminIncident,
  analyzeIncidentMedia,
  analyzeStandaloneImage,
  fetchAdminUsers,
  updateAdminUser,
  updateTeamStatus
} from '../services/api';
import { soundAlertService, SOUND_PROFILES, EmergencySoundProfile } from '../services/soundAlertService';

interface AdminDashboardProps {
  incidents: Incident[];
  resources: Resource[];
  currentUser?: any;
  openProfileTrigger?: number;
  onDataUpdated: () => void;
  onSelectIncident: (inc: Incident) => void;
  onOpenBroadcast: () => void;
  onProfileUpdated?: (user: any) => void;
  onSignOut?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  incidents,
  resources,
  currentUser,
  openProfileTrigger,
  onDataUpdated,
  onSelectIncident,
  onOpenBroadcast,
  onProfileUpdated,
  onSignOut
}) => {
  const [activeTab, setActiveTab] = useState<'queue' | 'forensics' | 'fleet' | 'users' | 'audit' | 'profile'>('queue');

  useEffect(() => {
    if (openProfileTrigger && openProfileTrigger > 0) {
      setActiveTab('profile');
    }
  }, [openProfileTrigger]);
  const [overview, setOverview] = useState<any>(null);
  const [adminRequests, setAdminRequests] = useState<Incident[]>(incidents);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Verification action state
  const [verifyNotes, setVerifyNotes] = useState('');
  const [overridePriority, setOverridePriority] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  // Standalone Forensics Lab state
  const [labImageSrc, setLabImageSrc] = useState('');
  const [labImageName, setLabImageName] = useState('');
  const [labResult, setLabResult] = useState<MediaForensicReport | null>(null);
  const [labLoading, setLabLoading] = useState(false);

  // Sound trigger preset
  const [selectedAlarm, setSelectedAlarm] = useState<EmergencySoundProfile>('SIREN_NDMA');

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [ov, reqs, usrs] = await Promise.all([
        fetchAdminOverview(),
        fetchAdminRequests(),
        fetchAdminUsers()
      ]);
      setOverview(ov);
      setAdminRequests(reqs);
      setAdminUsers(usrs);
      if (!selectedId && reqs.length > 0) {
        setSelectedId(reqs[0].id);
      }
    } catch (err: any) {
      showNotice(err.message || 'Unable to load admin console');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [incidents.length]);

  const filteredRequests = adminRequests.filter((r) => {
    const vStatus = r.verificationStatus || 'PENDING_REVIEW';
    const isResolvedOrCancelled = r.status === 'RESOLVED' || r.status === 'CANCELLED' || r.status === 'CLOSED';
    if (statusFilter === 'ACTIVE') {
      if (isResolvedOrCancelled) return false;
    } else if (statusFilter === 'PENDING_REVIEW') {
      if (vStatus !== 'PENDING_REVIEW' || isResolvedOrCancelled) return false;
    } else if (statusFilter === 'GENUINE') {
      if (vStatus !== 'GENUINE' || isResolvedOrCancelled) return false;
    } else if (statusFilter === 'ONGOING') {
      if (r.status !== 'TRIAGED' && r.status !== 'DISPATCHED' && r.status !== 'ON_SCENE' && (r.status as string) !== 'ASSIGNED') {
        return false;
      }
    } else if (statusFilter === 'COMPLETED') {
      if (r.status !== 'RESOLVED') return false;
    } else if (statusFilter === 'FAKE') {
      if (vStatus !== 'FAKE' && r.status !== 'CANCELLED') return false;
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const hit =
        r.title.toLowerCase().includes(q) ||
        r.trackingCode.toLowerCase().includes(q) ||
        (r.address || '').toLowerCase().includes(q) ||
        (r.reporterName || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const selectedIncident =
    filteredRequests.find((r) => r.id === selectedId) || filteredRequests[0] || null;

  const handleAnalyzeAttached = async (inc: Incident) => {
    setBusyAction('analyze');
    try {
      const res = await analyzeIncidentMedia(inc.id);
      setAdminRequests((prev) => prev.map((r) => (r.id === inc.id ? res.incident : r)));
      showNotice(`Forensic scan complete across ${res.mediaForensics?.length || 0} attached photo(s).`);
      loadAdminData();
    } catch (err: any) {
      showNotice(`Scan error: ${err.message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyDecision = async (verdict: 'GENUINE' | 'FAKE' | 'NEEDS_INFO') => {
    if (!selectedIncident) return;
    setBusyAction(verdict);
    try {
      const res = await verifyAdminIncident(selectedIncident.id, {
        verificationStatus: verdict,
        notes: verifyNotes.trim() || `Admin marked report ${verdict}`,
        priorityLevel: overridePriority || undefined
      });
      setAdminRequests((prev) =>
        prev.map((r) => (r.id === selectedIncident.id ? res.incident : r))
      );
      setVerifyNotes('');
      setOverridePriority('');
      if (verdict === 'GENUINE') {
        soundAlertService.playAlarmProfile('DISPATCH_PING');
      } else if (verdict === 'FAKE') {
        soundAlertService.playAlertChime('LOW');
      }
      showNotice(`Report ${selectedIncident.trackingCode} updated: ${verdict}`);
      onDataUpdated();
      loadAdminData();
    } catch (err: any) {
      showNotice(`Action failed: ${err.message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleLifecycleStatus = async (
    nextStatus: 'REPORTED' | 'TRIAGED' | 'ASSIGNED' | 'ON_SCENE' | 'RESOLVED' | 'CANCELLED'
  ) => {
    if (!selectedIncident) return;
    setBusyAction(`STATUS_${nextStatus}`);
    try {
      const res = await updateAdminIncidentStatus(selectedIncident.id, {
        status: nextStatus,
        notes: verifyNotes.trim() || `Admin marked report ${nextStatus}`,
        priorityLevel: overridePriority || undefined
      });
      setAdminRequests((prev) =>
        prev.map((r) => (r.id === selectedIncident.id ? res.incident : r))
      );
      setVerifyNotes('');
      setOverridePriority('');
      if (nextStatus === 'RESOLVED') {
        soundAlertService.playAlarmProfile('ALL_CLEAR');
      } else if (nextStatus === 'ASSIGNED' || nextStatus === 'ON_SCENE') {
        soundAlertService.playAlarmProfile('DISPATCH_PING');
      }
      showNotice(`Incident ${selectedIncident.trackingCode} status -> ${nextStatus}`);
      onDataUpdated();
      loadAdminData();
    } catch (err: any) {
      showNotice(`Status update failed: ${err.message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteIncident = async (inc: Incident) => {
    setBusyAction('DELETE');
    try {
      await deleteAdminIncident(inc.id);
      setAdminRequests((prev) => prev.filter((r) => r.id !== inc.id));
      if (selectedId === inc.id) {
        setSelectedId(null);
      }
      setConfirmDeleteId(null);
      soundAlertService.playAlertChime('LOW');
      showNotice(`Report ${inc.trackingCode} permanently deleted.`);
      onDataUpdated();
      loadAdminData();
    } catch (err: any) {
      showNotice(`Delete failed: ${err.message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleLabFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLabImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => setLabImageSrc(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleRunLabScan = async () => {
    if (!labImageSrc.trim()) return;
    setLabLoading(true);
    try {
      const report = await analyzeStandaloneImage(labImageSrc.trim(), labImageName || 'Suspect Upload');
      setLabResult(report);
    } catch (err: any) {
      showNotice(`Forensic scan failed: ${err.message}`);
    } finally {
      setLabLoading(false);
    }
  };

  const handleUserUpdate = async (userId: string, patch: { role?: string; isActive?: boolean }) => {
    try {
      await updateAdminUser(userId, patch);
      showNotice('User permissions updated.');
      loadAdminData();
    } catch (err: any) {
      showNotice(err.message);
    }
  };

  const handleTeamStatus = async (teamId: string, status: string) => {
    try {
      await updateTeamStatus(teamId, { status });
      showNotice(`Team status set to ${status}.`);
      onDataUpdated();
    } catch (err: any) {
      showNotice(err.message);
    }
  };

  const renderVerificationBadge = (status?: string) => {
    switch (status) {
      case 'GENUINE':
        return <span className="badge badge-success" style={{ fontSize: 10 }}>GENUINE</span>;
      case 'FAKE':
        return <span className="badge badge-critical" style={{ fontSize: 10 }}>FAKE / REJECTED</span>;
      case 'NEEDS_INFO':
        return <span className="badge badge-warning" style={{ fontSize: 10 }}>NEEDS INFO</span>;
      default:
        return <span className="badge badge-info" style={{ fontSize: 10 }}>PENDING REVIEW</span>;
    }
  };

  const renderForensicCard = (rep: MediaForensicReport, idx: number, previewSrc?: string) => {
    const isAi = rep.verdict === 'CONFIRMED_AI_METADATA' || rep.verdict === 'HIGH_AI_RISK';
    const isAuth = rep.verdict === 'LIKELY_AUTHENTIC_CAMERA';
    const badgeCls = isAi ? 'badge-critical' : isAuth ? 'badge-success' : 'badge-warning';

    return (
      <div
        key={idx}
        className="card"
        style={{
          padding: 12,
          borderLeft: `3px solid ${isAi ? 'var(--status-critical)' : isAuth ? 'var(--status-success)' : 'var(--status-high)'}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {previewSrc && (
              <img
                src={previewSrc}
                alt={rep.label}
                onClick={() => setLightboxSrc(previewSrc)}
                style={{
                  width: 48,
                  height: 48,
                  objectFit: 'cover',
                  borderRadius: 6,
                  border: '1px solid var(--border-default)',
                  cursor: 'zoom-in'
                }}
              />
            )}
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>{rep.label}</div>
              <div className="num-tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {rep.format || 'IMAGE'} {rep.dimensions ? `• ${rep.dimensions}` : ''} {rep.byteSize ? `• ${(rep.byteSize / 1024).toFixed(1)} KB` : ''}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className={`badge ${badgeCls}`} style={{ fontSize: 10 }}>
              {rep.verdict.replace(/_/g, ' ')}
            </span>
            <span className="gh-counter num-tabular" title="AI Generation Risk Score">
              AI Risk: {rep.aiProbabilityScore}%
            </span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 6, fontSize: 11 }}>
          <div style={{ background: 'var(--bg-surface)', padding: '6px 8px', borderRadius: 5, border: '1px solid var(--border-subtle)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>CAMERA EXIF</div>
            <div style={{ fontWeight: 600, color: rep.exifCameraPresent ? 'var(--status-success)' : 'var(--status-high)' }}>
              {rep.exifCameraPresent ? 'Detected' : 'Missing / Stripped'}
            </div>
          </div>
          <div style={{ background: 'var(--bg-surface)', padding: '6px 8px', borderRadius: 5, border: '1px solid var(--border-subtle)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>LAPLACIAN NOISE σ</div>
            <div className="num-tabular" style={{ fontWeight: 600 }}>
              {rep.noiseResidualStdDev != null ? rep.noiseResidualStdDev : 'N/A'}
            </div>
          </div>
          <div style={{ background: 'var(--bg-surface)', padding: '6px 8px', borderRadius: 5, border: '1px solid var(--border-subtle)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>AI SIGNATURES</div>
            <div style={{ fontWeight: 600, color: (rep.aiSignatures?.length || 0) > 0 ? 'var(--status-critical)' : 'var(--text-primary)' }}>
              {(rep.aiSignatures?.length || 0) > 0 ? rep.aiSignatures!.join(', ') : 'None found'}
            </div>
          </div>
        </div>

        {rep.findings && rep.findings.length > 0 && (
          <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            {rep.findings.map((f, fIdx) => (
              <li key={fIdx}>{f}</li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 0 24px', maxWidth: 1320, width: '100%', margin: '0 auto' }}>
      {toast && (
        <div
          className="toast-notification"
          style={{ position: 'fixed', top: 16, right: 16, zIndex: 9999, padding: '10px 14px', fontSize: 12, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}
        >
          <CheckCircle2 size={14} color="var(--accent-cyan)" />
          <span>{toast}</span>
        </div>
      )}

      {lightboxSrc && (
        <div className="modal-overlay" onClick={() => setLightboxSrc(null)} style={{ zIndex: 9998 }}>
          <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '88vh' }} onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setLightboxSrc(null)}
              className="btn-icon"
              style={{ position: 'absolute', top: -14, right: -14, background: 'var(--bg-surface)', border: '1px solid var(--border-default)' }}
            >
              <X size={16} />
            </button>
            <img src={lightboxSrc} alt="Evidence zoom" style={{ maxWidth: '88vw', maxHeight: '84vh', borderRadius: 8, border: '1px solid var(--border-default)' }} />
          </div>
        </div>
      )}

      {/* Admin Command Header */}
      <div className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 240px' }}>
          <ShieldCheck size={19} color="var(--tiranga-saffron)" style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 14.5, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                Admin Command &amp; Verification Center
              </h2>
              <span className="badge badge-saffron" style={{ fontSize: 9.5 }}>ADMIN ONLY</span>
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
              Verify genuine vs fake citizen reports, inspect AI-generated photo forensics, manage fleet &amp; operator RBAC
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', maxWidth: '100%' }}>
          <select
            value={selectedAlarm}
            onChange={(e) => setSelectedAlarm(e.target.value as EmergencySoundProfile)}
            className="form-select"
            style={{ fontSize: 11, height: 30, padding: '2px 8px', flex: '1 1 155px', minWidth: 0, maxWidth: '100%' }}
            aria-label="Admin emergency alarm selector"
          >
            {SOUND_PROFILES.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
          <button
            onClick={() => soundAlertService.playAlarmProfile(selectedAlarm)}
            className="btn btn-secondary"
            style={{ fontSize: 11.5, padding: '4px 10px' }}
            title="Trigger selected emergency alarm audio"
          >
            <Volume2 size={13} />
            <span>Trigger Alarm</span>
          </button>
          <button onClick={onOpenBroadcast} className="btn btn-saffron" style={{ fontSize: 11.5, padding: '4px 10px' }}>
            CAP Broadcast
          </button>
          <button onClick={loadAdminData} disabled={loading} className="btn btn-secondary" style={{ fontSize: 11.5, padding: '4px 10px' }}>
            <RefreshCw size={12} className={loading ? 'spin-anim' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Admin KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Pending Verification</div>
          <div className="num-tabular" style={{ fontSize: 19, fontWeight: 700, color: 'var(--status-high)', marginTop: 2 }}>
            {overview?.pendingReviewCount ?? adminRequests.filter((r) => (r.verificationStatus || 'PENDING_REVIEW') === 'PENDING_REVIEW').length}
          </div>
        </div>
        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Verified Genuine</div>
          <div className="num-tabular" style={{ fontSize: 19, fontWeight: 700, color: 'var(--status-success)', marginTop: 2 }}>
            {overview?.genuineCount ?? 0}
          </div>
        </div>
        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Flagged Fake</div>
          <div className="num-tabular" style={{ fontSize: 19, fontWeight: 700, color: 'var(--status-critical)', marginTop: 2 }}>
            {overview?.fakeCount ?? 0}
          </div>
        </div>
        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Ongoing / Completed</div>
          <div className="num-tabular" style={{ fontSize: 19, fontWeight: 700, color: 'var(--accent-cyan)', marginTop: 2 }}>
            {overview?.ongoingCount ?? 0} / <span style={{ color: 'var(--tiranga-green-light)' }}>{overview?.completedCount ?? 0}</span>
          </div>
        </div>
        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>AI Media Flags</div>
          <div className="num-tabular" style={{ fontSize: 19, fontWeight: 700, color: 'var(--tiranga-saffron)', marginTop: 2 }}>
            {overview?.suspectedAiMediaCount ?? 0}
          </div>
        </div>
        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Accounts / Teams</div>
          <div className="num-tabular" style={{ fontSize: 19, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
            {overview?.totalUsers ?? adminUsers.length} / {overview?.totalTeams ?? resources.length}
          </div>
        </div>
      </div>

      {/* Admin Workspace Tabs */}
      <div className="segmented-control touch-scroll-x" style={{ alignSelf: 'flex-start', width: '100%', maxWidth: '100%' }}>
        {[
          { id: 'queue', label: 'Report Verification', icon: <ShieldAlert size={13} /> },
          { id: 'forensics', label: 'AI Photo Forensics Lab', icon: <ScanSearch size={13} /> },
          { id: 'fleet', label: 'Fleet Control', icon: <Truck size={13} /> },
          { id: 'users', label: 'Users & RBAC', icon: <Users size={13} /> },
          { id: 'audit', label: 'Audit Trail', icon: <FileText size={13} /> },
          { id: 'profile', label: 'Admin Profile', icon: <UserCheck size={13} /> }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`segmented-btn ${activeTab === tab.id ? 'active' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, flexShrink: 0 }}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Incident Verification & Media Review */}
      {activeTab === 'queue' && (
        <div className="grid-responsive-2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 0.95fr) minmax(0, 1.35fr)', gap: 10, alignItems: 'start', width: '100%' }}>
          {/* Left Queue */}
          <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            <div style={{ position: 'relative' }}>
              <Search size={13} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Search tracking ID, title, reporter..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-input"
                style={{ paddingLeft: 28, fontSize: 12 }}
              />
            </div>

            <div className="touch-scroll-x" style={{ display: 'flex', gap: 4, paddingBottom: 2, width: '100%' }}>
              {[
                { key: 'ACTIVE', label: 'Active Queue' },
                { key: 'PENDING_REVIEW', label: 'Pending Review' },
                { key: 'GENUINE', label: 'Genuine' },
                { key: 'ONGOING', label: 'Ongoing' },
                { key: 'COMPLETED', label: 'Completed' },
                { key: 'FAKE', label: 'Fake / Cancelled' },
                { key: 'ALL', label: 'All Reports' }
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => {
                    setStatusFilter(f.key);
                    setConfirmDeleteId(null);
                  }}
                  className={`btn ${statusFilter === f.key ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: 10.5, padding: '3px 9px', whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 540, overflowY: 'auto' }}>
              {filteredRequests.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                  No incident reports match this filter.
                </div>
              ) : (
                filteredRequests.map((inc) => {
                  const isSel = selectedIncident?.id === inc.id;
                  const maxAiRisk = Math.max(
                    0,
                    ...(inc.mediaForensics || []).map((m) => m.aiProbabilityScore || 0)
                  );
                  return (
                    <div
                      key={inc.id}
                      onClick={() => {
                        setSelectedId(inc.id);
                        setConfirmDeleteId(null);
                      }}
                      style={{
                        padding: '10px 11px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: isSel ? 'var(--bg-active)' : 'var(--bg-surface)',
                        border: `1px solid ${isSel ? 'var(--accent-blue)' : 'var(--border-subtle)'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                        <span className="font-mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent-cyan)' }}>
                          {inc.trackingCode}
                        </span>
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                          {renderVerificationBadge(inc.verificationStatus)}
                          <span className={`badge ${inc.severityLabel === 'CRITICAL' ? 'badge-critical' : 'badge-medium'}`} style={{ fontSize: 9.5 }}>
                            {inc.severityLabel}
                          </span>
                        </div>
                      </div>

                      <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                        {inc.title}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)', flexWrap: 'wrap', gap: 6 }}>
                        <span>{inc.reporterName || 'Citizen'} • {inc.status}</span>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <span>{inc.mediaUrls?.length || 0} photos</span>
                          <span>{inc.videoUrls?.length || 0} videos</span>
                          {maxAiRisk >= 60 && (
                            <span style={{ color: 'var(--status-critical)', fontWeight: 700 }}>
                              AI {maxAiRisk}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Admin Review & Action Inspector */}
          <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {!selectedIncident ? (
              <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
                Select an emergency report to verify details, analyze uploaded photos/videos, and take action.
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span className="font-mono" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-cyan)' }}>
                        {selectedIncident.trackingCode}
                      </span>
                      {renderVerificationBadge(selectedIncident.verificationStatus)}
                      <span className="badge badge-secondary" style={{ fontSize: 10 }}>
                        {selectedIncident.status}
                      </span>
                    </div>
                    <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                      {selectedIncident.title}
                    </h3>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {selectedIncident.address} ({selectedIncident.latitude.toFixed(4)}°N, {selectedIncident.longitude.toFixed(4)}°E)
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      onClick={() => onSelectIncident(selectedIncident)}
                      className="btn btn-secondary"
                      style={{ fontSize: 11.5 }}
                    >
                      <Crosshair size={13} />
                      <span>Open Dispatch Modal</span>
                    </button>
                    {confirmDeleteId === selectedIncident.id ? (
                      <>
                        <button
                          onClick={() => handleDeleteIncident(selectedIncident)}
                          disabled={busyAction !== null}
                          className="btn btn-danger"
                          style={{ fontSize: 11.5 }}
                        >
                          <Trash2 size={13} />
                          <span>{busyAction === 'DELETE' ? 'Deleting...' : 'Confirm Delete'}</span>
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={busyAction !== null}
                          className="btn btn-secondary"
                          style={{ fontSize: 11.5 }}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(selectedIncident.id)}
                        disabled={busyAction !== null}
                        className="btn btn-secondary"
                        style={{ fontSize: 11.5, color: 'var(--status-critical)', borderColor: 'var(--status-critical-border)' }}
                      >
                        <Trash2 size={13} />
                        <span>Delete Report</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Reporter / Citizen Identity Box */}
                <div
                  style={{
                    padding: '9px 12px',
                    background: 'var(--bg-surface)',
                    border: `1px solid ${selectedIncident.reporterUserId ? 'var(--tiranga-green-border)' : 'var(--border-subtle)'}`,
                    borderRadius: 6,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    fontSize: 11.5
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                      Submitted By: {selectedIncident.reporterName || 'Citizen Reporter'}
                    </span>
                    <span className={`badge ${selectedIncident.reporterUserId ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                      {selectedIncident.reporterUserId ? 'LOGGED-IN CITIZEN' : 'GUEST / SKIPPED LOGIN'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, color: 'var(--text-secondary)', fontSize: 11 }}>
                    {selectedIncident.reporterUsername && (
                      <span>
                        Username: <b className="font-mono">@{selectedIncident.reporterUsername}</b>
                      </span>
                    )}
                    {selectedIncident.reporterEmail && (
                      <span>
                        Email: <b>{selectedIncident.reporterEmail}</b>
                      </span>
                    )}
                    {selectedIncident.reporterContact && (
                      <span>
                        Phone: <b className="num-tabular">{selectedIncident.reporterContact}</b>
                      </span>
                    )}
                    {selectedIncident.reporterUserId && (
                      <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                        ID: {selectedIncident.reporterUserId}
                      </span>
                    )}
                  </div>
                </div>

                {selectedIncident.description && (
                  <div style={{ padding: 10, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 6, fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.45 }}>
                    {selectedIncident.description}
                  </div>
                )}

                {/* Photos & AI Forensics */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Camera size={13} color="var(--accent-cyan)" />
                      <span>Submitted Photos ({selectedIncident.mediaUrls?.length || 0}) &amp; AI Photo Analysis</span>
                    </div>
                    {(selectedIncident.mediaUrls?.length || 0) > 0 && (
                      <button
                        onClick={() => handleAnalyzeAttached(selectedIncident)}
                        disabled={busyAction === 'analyze'}
                        className="btn btn-secondary"
                        style={{ fontSize: 11, padding: '4px 10px' }}
                      >
                        <ScanSearch size={12} />
                        <span>{busyAction === 'analyze' ? 'Analyzing...' : 'Run AI Photo Scan'}</span>
                      </button>
                    )}
                  </div>

                  {!selectedIncident.mediaUrls || selectedIncident.mediaUrls.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '8px 10px', background: 'var(--bg-surface)', borderRadius: 6, border: '1px dashed var(--border-subtle)' }}>
                      No photos attached by citizen.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {(selectedIncident.mediaForensics && selectedIncident.mediaForensics.length > 0
                        ? selectedIncident.mediaForensics
                        : selectedIncident.mediaUrls.map((_, idx) => ({
                            label: `Photo #${idx + 1}`,
                            analyzedAt: '',
                            status: 'PENDING',
                            aiProbabilityScore: 0,
                            authenticityScore: 100,
                            verdict: 'INCONCLUSIVE_MANUAL_REVIEW',
                            findings: ['Click "Run AI Photo Scan" to inspect EXIF metadata, generator tags, and pixel noise.']
                          }))
                      ).map((rep, idx) => renderForensicCard(rep as MediaForensicReport, idx, selectedIncident.mediaUrls?.[idx]))}
                    </div>
                  )}
                </div>

                {/* Video Evidence Links */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Video size={13} color="var(--tiranga-saffron)" />
                    <span>Submitted Video Links ({selectedIncident.videoUrls?.length || 0})</span>
                  </div>
                  {!selectedIncident.videoUrls || selectedIncident.videoUrls.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '8px 10px', background: 'var(--bg-surface)', borderRadius: 6, border: '1px dashed var(--border-subtle)' }}>
                      No video links attached.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {selectedIncident.videoUrls.map((vUrl, idx) => (
                        <a
                          key={idx}
                          href={vUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '6px 10px',
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 6,
                            fontSize: 11.5,
                            color: 'var(--accent-cyan)',
                            textDecoration: 'none'
                          }}
                        >
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{vUrl}</span>
                          <ExternalLink size={12} style={{ flexShrink: 0 }} />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {/* Admin Verification Decision Console */}
                <div className="card" style={{ padding: 12, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-primary)' }}>
                    Admin Verification &amp; Action
                  </div>

                  {selectedIncident.verifiedBy && (
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      Last reviewed by <b>{selectedIncident.verifiedBy}</b>:{' '}
                      {selectedIncident.verificationNotes || 'No note'}
                    </div>
                  )}

                  <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 8 }}>
                    <input
                      type="text"
                      placeholder="Verification reason / admin notes (recorded in audit log)..."
                      value={verifyNotes}
                      onChange={(e) => setVerifyNotes(e.target.value)}
                      className="form-input"
                      style={{ fontSize: 12 }}
                    />
                    <select
                      value={overridePriority}
                      onChange={(e) => setOverridePriority(e.target.value)}
                      className="form-select"
                      style={{ fontSize: 12 }}
                      aria-label="Override priority"
                    >
                      <option value="">Keep Priority ({selectedIncident.severityLabel})</option>
                      <option value="CRITICAL">Set CRITICAL</option>
                      <option value="HIGH">Set HIGH</option>
                      <option value="MEDIUM">Set MEDIUM</option>
                      <option value="LOW">Set LOW</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      1. Report Verification (Genuine vs Fake)
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        onClick={() => handleVerifyDecision('GENUINE')}
                        disabled={busyAction !== null}
                        className="btn btn-primary"
                        style={{ flex: '1 1 140px', background: 'var(--tiranga-green)', borderColor: 'var(--tiranga-green)', fontSize: 12 }}
                      >
                        <CheckCircle2 size={14} />
                        <span>{busyAction === 'GENUINE' ? 'Saving...' : 'Mark GENUINE & Triage'}</span>
                      </button>

                      <button
                        onClick={() => handleVerifyDecision('FAKE')}
                        disabled={busyAction !== null}
                        className="btn btn-danger"
                        style={{ flex: '1 1 130px', fontSize: 12 }}
                      >
                        <XCircle size={14} />
                        <span>{busyAction === 'FAKE' ? 'Rejecting...' : 'Flag FAKE & Cancel'}</span>
                      </button>

                      <button
                        onClick={() => handleVerifyDecision('NEEDS_INFO')}
                        disabled={busyAction !== null}
                        className="btn btn-secondary"
                        style={{ flex: '1 1 110px', fontSize: 12 }}
                      >
                        <AlertTriangle size={14} />
                        <span>Request Info</span>
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      2. Operational Lifecycle Status (Citizen Tracker)
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {[
                        { status: 'REPORTED' as const, label: 'Mark Pending', color: 'var(--status-high)' },
                        { status: 'ASSIGNED' as const, label: 'Mark Ongoing', color: '#1e3a8a' },
                        { status: 'ON_SCENE' as const, label: 'On Scene', color: 'var(--accent-cyan)' },
                        { status: 'RESOLVED' as const, label: 'Mark Completed', color: 'var(--tiranga-green)' },
                        { status: 'CANCELLED' as const, label: 'Cancel Ticket', color: 'var(--status-critical)' }
                      ].map((opt) => {
                        const isCurrent = selectedIncident.status === opt.status || (opt.status === 'ASSIGNED' && selectedIncident.status === 'DISPATCHED');
                        return (
                          <button
                            key={opt.status}
                            onClick={() => handleLifecycleStatus(opt.status)}
                            disabled={busyAction !== null}
                            className={`btn ${isCurrent ? 'btn-primary' : 'btn-secondary'}`}
                            style={{
                              flex: '1 1 105px',
                              fontSize: 11.5,
                              background: isCurrent ? opt.color : undefined,
                              borderColor: isCurrent ? opt.color : undefined
                            }}
                          >
                            <span>{busyAction === `STATUS_${opt.status}` ? 'Updating...' : opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      <b style={{ color: 'var(--status-critical)' }}>Permanent Removal:</b> Deletes this report and any linked unit assignments.
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {confirmDeleteId === selectedIncident.id ? (
                        <>
                          <button
                            onClick={() => handleDeleteIncident(selectedIncident)}
                            disabled={busyAction !== null}
                            className="btn btn-danger"
                            style={{ fontSize: 11.5 }}
                          >
                            <Trash2 size={13} />
                            <span>{busyAction === 'DELETE' ? 'Deleting...' : 'Confirm Permanent Delete'}</span>
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={busyAction !== null}
                            className="btn btn-secondary"
                            style={{ fontSize: 11.5 }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(selectedIncident.id)}
                          disabled={busyAction !== null}
                          className="btn btn-danger"
                          style={{ fontSize: 11.5 }}
                        >
                          <Trash2 size={13} />
                          <span>Delete Report</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Standalone AI Photo Forensics Lab */}
      {activeTab === 'forensics' && (
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <h3 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>AI-Generated Photo Forensics Lab</h3>
            <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
              Inspect binary EXIF camera tags, PNG Stable Diffusion / Midjourney / C2PA metadata chunks, resolution grid alignment, and Laplacian spatial sensor noise variance.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="btn btn-secondary" style={{ cursor: 'pointer', fontSize: 12 }}>
              <Upload size={13} />
              <span>Upload Suspect Photo</span>
              <input type="file" accept="image/*" onChange={handleLabFileSelect} style={{ display: 'none' }} />
            </label>

            <input
              type="url"
              placeholder="Or paste image URL (https://...)..."
              value={labImageSrc.startsWith('data:') ? '' : labImageSrc}
              onChange={(e) => {
                setLabImageName('Remote Image URL');
                setLabImageSrc(e.target.value);
              }}
              className="form-input"
              style={{ flex: 1, minWidth: 220, fontSize: 12 }}
            />

            <button
              onClick={handleRunLabScan}
              disabled={!labImageSrc.trim() || labLoading}
              className="btn btn-primary"
              style={{ fontSize: 12 }}
            >
              <ScanSearch size={14} />
              <span>{labLoading ? 'Analyzing...' : 'Analyze Image'}</span>
            </button>
          </div>

          {labImageSrc && (
            <div className="grid-responsive-2" style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 12, alignItems: 'start' }}>
              <div className="card" style={{ padding: 8 }}>
                <img
                  src={labImageSrc}
                  alt="Forensic sample preview"
                  style={{ width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 4, display: 'block' }}
                />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6, textAlign: 'center' }}>
                  {labImageName || 'Sample Preview'}
                </div>
              </div>

              <div>
                {labResult ? (
                  renderForensicCard(labResult, 0)
                ) : (
                  <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, border: '1px dashed var(--border-subtle)', borderRadius: 6 }}>
                    Click "Analyze Image" to run metadata &amp; pixel forensics on this photo.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Fleet Control */}
      {activeTab === 'fleet' && (
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Fleet &amp; Unit Readiness Control ({resources.length})</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(250px, 100%), 1fr))', gap: 10 }}>
            {resources.map((res) => (
              <div key={res.id} className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700 }}>{res.callSign}</span>
                  <span className={`badge ${res.status === 'AVAILABLE' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                    {res.status}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {res.type} • Zone: {res.zoneId} • Radio: {res.contactRadio || 'N/A'}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['AVAILABLE', 'DISPATCHED', 'MAINTENANCE'].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleTeamStatus(res.id, st)}
                      disabled={res.status === st}
                      className={`btn ${res.status === st ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ flex: '1 1 85px', fontSize: 10, padding: '4px 6px' }}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Users & RBAC Governance */}
      {activeTab === 'users' && (
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Platform Accounts &amp; Role Management ({adminUsers.length})</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)', fontSize: 10.5 }}>
                  <th style={{ padding: '8px 6px' }}>User</th>
                  <th style={{ padding: '8px 6px' }}>Email</th>
                  <th style={{ padding: '8px 6px' }}>Organization</th>
                  <th style={{ padding: '8px 6px' }}>Role</th>
                  <th style={{ padding: '8px 6px' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {adminUsers.map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px 6px', fontWeight: 600 }}>{u.fullName} <span className="font-mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>({u.username})</span></td>
                    <td style={{ padding: '8px 6px', color: 'var(--text-secondary)' }}>{u.email}</td>
                    <td style={{ padding: '8px 6px', color: 'var(--text-muted)' }}>{u.organization || 'Public / Citizen'}</td>
                    <td style={{ padding: '8px 6px' }}>
                      <select
                        value={u.role}
                        onChange={(e) => handleUserUpdate(u.id, { role: e.target.value })}
                        className="form-select"
                        style={{ fontSize: 11, height: 28, padding: '2px 6px', width: 145 }}
                      >
                        {['ADMIN', 'DISPATCHER', 'FIELD_RESPONDER', 'PUBLIC'].map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ padding: '8px 6px' }}>
                      <button
                        onClick={() => handleUserUpdate(u.id, { isActive: !u.isActive })}
                        className={`btn ${u.isActive ? 'btn-secondary' : 'btn-danger'}`}
                        style={{ fontSize: 10.5, padding: '3px 9px' }}
                      >
                        {u.isActive ? 'Active (Disable)' : 'Disabled (Enable)'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Audit Trail */}
      {activeTab === 'audit' && (
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Immutable Administrative Audit Trail</h3>
          {!overview?.recentAuditLogs || overview.recentAuditLogs.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              No audit log actions recorded yet.
            </div>
          ) : (
            overview.recentAuditLogs.map((log: any) => (
              <div key={log.id} className="card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: 11 }}>
                  <span className="badge badge-info" style={{ fontSize: 9.5 }}>{log.action}</span>
                  <span className="num-tabular" style={{ color: 'var(--text-muted)' }}>
                    {log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}
                  </span>
                </div>
                <div style={{ fontSize: 12, fontWeight: 600 }}>
                  {log.entityType} ({log.entityId}) by {log.actorName || log.actorId}
                </div>
                {log.overrideReason && (
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{log.overrideReason}</div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 6: Admin Profile */}
      {activeTab === 'profile' && (
        <div className="tab-panel-fade" style={{ maxWidth: 760 }}>
          <ProfilePanel
            user={currentUser}
            variant="ADMIN"
            onProfileUpdated={(updated) => onProfileUpdated?.(updated)}
            onSignOut={onSignOut}
          />
        </div>
      )}
    </div>
  );
};
