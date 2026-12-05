import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import { Map, List, Columns2, Zap, Trash2, ArrowLeft, X } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { IncidentQueue } from './components/IncidentQueue';
import { LoginPage } from './components/LoginPage';
import {
  fetchIncidents,
  fetchResources,
  fetchHospitals,
  fetchPredictions,
  fetchZones,
  fetchAlerts,
  syncExternalFeeds,
  clearSimulationDrill
} from './services/api';
import { Incident, Resource, Hospital, PredictionAlert, UserRole } from './types';
import type { AlertItem } from './components/AlertCenterDrawer';
import { soundAlertService } from './services/soundAlertService';
import { emergencyStompClient } from './services/stompClient';

const LiveMap = lazy(() => import('./components/LiveMap').then((m) => ({ default: m.LiveMap })));
const IncidentDetailModal = lazy(() =>
  import('./components/IncidentDetailModal').then((m) => ({ default: m.IncidentDetailModal }))
);
const CitizenReportingModal = lazy(() =>
  import('./components/CitizenReportingModal').then((m) => ({ default: m.CitizenReportingModal }))
);
const ResponderView = lazy(() =>
  import('./components/ResponderView').then((m) => ({ default: m.ResponderView }))
);
const HospitalTriagePanel = lazy(() =>
  import('./components/HospitalTriagePanel').then((m) => ({ default: m.HospitalTriagePanel }))
);
const StateNationalRollup = lazy(() =>
  import('./components/StateNationalRollup').then((m) => ({ default: m.StateNationalRollup }))
);
const PredictionSimulationModal = lazy(() =>
  import('./components/PredictionSimulationModal').then((m) => ({ default: m.PredictionSimulationModal }))
);
const BroadcastModal = lazy(() =>
  import('./components/BroadcastModal').then((m) => ({ default: m.BroadcastModal }))
);
const AuditLogModal = lazy(() =>
  import('./components/AuditLogModal').then((m) => ({ default: m.AuditLogModal }))
);
const MetricsHealthModal = lazy(() =>
  import('./components/MetricsHealthModal').then((m) => ({ default: m.MetricsHealthModal }))
);
const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const LiveDisasterFeedsModal = lazy(() =>
  import('./components/LiveDisasterFeedsModal').then((m) => ({ default: m.LiveDisasterFeedsModal }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const MinimalGuestDashboard = lazy(() =>
  import('./components/MinimalGuestDashboard').then((m) => ({ default: m.MinimalGuestDashboard }))
);
const TrackReportModal = lazy(() =>
  import('./components/ReportTrackerCard').then((m) => ({ default: m.TrackReportModal }))
);
const AlertCenterDrawer = lazy(() =>
  import('./components/AlertCenterDrawer').then((m) => ({ default: m.AlertCenterDrawer }))
);
const ProfilePanel = lazy(() =>
  import('./components/ProfilePanel').then((m) => ({ default: m.ProfilePanel }))
);

const ViewLoadingFallback: React.FC = () => (
  <div
    className="panel"
    style={{
      height: '100%',
      minHeight: 280,
      display: 'grid',
      placeItems: 'center',
      color: 'var(--text-muted)',
      fontSize: 12.5,
      fontWeight: 500
    }}
  >
    Loading operational module...
  </div>
);

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      const token = localStorage.getItem('aegisops_token');
      const saved = localStorage.getItem('aegisops_user');
      if (token && saved) return JSON.parse(saved);
    } catch {}
    return {
      username: 'guest_citizen',
      fullName: 'Guest Citizen',
      role: 'CITIZEN',
      zoneId: 'zone-ndma-in'
    };
  });

  const [activeRole, setActiveRole] = useState<UserRole>(() => {
    try {
      const token = localStorage.getItem('aegisops_token');
      const saved = localStorage.getItem('aegisops_user');
      if (token && saved) return JSON.parse(saved).role || 'CITIZEN';
    } catch {}
    return 'CITIZEN';
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem('aegisops_token') && localStorage.getItem('aegisops_user'));
    } catch {
      return false;
    }
  });

  const [guestSkippedLogin, setGuestSkippedLogin] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('aegisops_skip_login') === 'true';
    } catch {
      return false;
    }
  });

  const [activeZone, setActiveZone] = useState<string>('zone-ndma-in');
  const [activeView, setActiveView] = useState<'admin' | 'dashboard' | 'responder' | 'hospital' | 'command' | 'profile'>(() => {
    try {
      const hash = window.location.hash.replace('#', '');
      const isStaff = activeRole === 'ADMIN' || activeRole === 'DISPATCHER' || activeRole === 'FIELD_RESPONDER';
      if (['admin', 'dashboard', 'responder', 'hospital', 'command', 'profile'].includes(hash)) {
        if (hash === 'admin' && activeRole !== 'ADMIN') return 'dashboard';
        if ((hash === 'command' || hash === 'responder') && !isStaff) return 'dashboard';
        return hash as any;
      }
    } catch {}
    return activeRole === 'ADMIN' ? 'admin' : 'dashboard';
  });

  useEffect(() => {
    try {
      window.location.hash = activeView;
    } catch {}
  }, [activeView]);

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '');
      const isStaff = activeRole === 'ADMIN' || activeRole === 'DISPATCHER' || activeRole === 'FIELD_RESPONDER';
      if (['admin', 'dashboard', 'responder', 'hospital', 'command', 'profile'].includes(hash)) {
        if (hash === 'admin' && activeRole !== 'ADMIN') {
          setActiveView('dashboard');
        } else if ((hash === 'command' || hash === 'responder') && !isStaff) {
          setActiveView('dashboard');
        } else {
          setActiveView(hash as any);
        }
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [activeRole]);

  const [operationalMode, setOperationalMode] = useState<'LIVE' | 'SIMULATION'>('LIVE');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aegisops_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('aegisops_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('aegisops_theme_v2');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {}
    return 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('aegisops_theme_v2', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [predictions, setPredictions] = useState<PredictionAlert[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [showAlertCenter, setShowAlertCenter] = useState<boolean>(false);
  const [isSyncingFeeds, setIsSyncingFeeds] = useState<boolean>(false);

  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [audioMuted, setAudioMuted] = useState<boolean>(() => soundAlertService.getPreferences().isMuted);

  const handleToggleMute = (muted: boolean) => {
    setAudioMuted(muted);
    soundAlertService.setMuted(muted);
  };

  // Modals
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [showTrackModal, setShowTrackModal] = useState<boolean>(false);
  const [showSimulationModal, setShowSimulationModal] = useState<boolean>(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState<boolean>(false);
  const [showAuditModal, setShowAuditModal] = useState<boolean>(false);
  const [showMetricsModal, setShowMetricsModal] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showFeedsModal, setShowFeedsModal] = useState<boolean>(false);

  // Service Worker Registration for Offline PWA
  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.log('[PWA Service Worker] Registration notice:', err);
      });
    }
  }, []);

  const refreshTimerRef = useRef<number | null>(null);

  const loadAllData = useCallback(async (roleOverride?: UserRole) => {
    const effectiveRole = roleOverride ?? activeRole;
    const isAdminUser = effectiveRole === 'ADMIN';
    try {
      const [incList, resList, hospList, predList, zoneList, alertList] = await Promise.all([
        isAdminUser ? fetchIncidents({ zone: activeZone }).catch(() => []) : Promise.resolve([]),
        fetchResources({ zone: activeZone }).catch(() => []),
        fetchHospitals(activeZone).catch(() => []),
        fetchPredictions(activeZone).catch(() => []),
        fetchZones().catch(() => []),
        fetchAlerts().catch(() => [])
      ]);
      setIncidents(isAdminUser ? incList || [] : []);
      setResources(resList || []);
      setHospitals(hospList || []);
      setPredictions(predList || []);
      setZones(zoneList || []);
      setAlerts(alertList || []);
    } catch (e) {
      console.error('Error fetching data:', e);
    }
  }, [activeRole, activeZone]);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      refreshTimerRef.current = null;
      loadAllData();
    }, 250);
  }, [loadAllData]);

  // Initial Load & Zone/Role-driven Refetch
  useEffect(() => {
    loadAllData(activeRole);
  }, [loadAllData, activeRole]);

  // Real-Time STOMP over SockJS Live Telemetry & Alerts
  useEffect(() => {
    const unsubStatus = emergencyStompClient.onStatusChange((status) => {
      setWsConnected(status === 'CONNECTED');
    });

    const unsubEvents = emergencyStompClient.on('*', (eventType, data) => {
      if (eventType === 'ALERT_ISSUED' || eventType === 'ALERT_BROADCAST') {
        const severity = data?.alert?.severity || data?.severity || 'HIGH';
        const hazard = data?.alert?.riskType || data?.riskType || eventType;
        soundAlertService.playHazardAlert(hazard, severity);
        scheduleRefresh();
      } else if (
        eventType === 'REQUEST_CREATED' ||
        eventType === 'INCIDENT_CREATED' ||
        eventType === 'REQUEST_OVERRIDDEN' ||
        eventType === 'REQUEST_PRIORITY_OVERRIDDEN' ||
        eventType === 'REQUEST_VERIFIED' ||
        eventType === 'REQUEST_ASSIGNED' ||
        eventType === 'ASSIGNMENT_CREATED' ||
        eventType === 'TEAM_STATUS_UPDATED' ||
        eventType === 'RESOURCE_STATUS_CHANGED'
      ) {
        if (eventType === 'REQUEST_ASSIGNED' || eventType === 'ASSIGNMENT_CREATED') {
          soundAlertService.playAlarmProfile('DISPATCH_PING');
        } else if (data?.status === 'RESOLVED') {
          soundAlertService.playAlarmProfile('ALL_CLEAR');
        } else if (data?.priorityLevel === 'CRITICAL' || data?.isLifeThreatening || data?.severityLabel === 'CRITICAL') {
          soundAlertService.playHazardAlert(data?.incidentType || data?.type || '', 'CRITICAL');
        } else {
          soundAlertService.playHazardAlert(data?.incidentType || data?.type || '', 'MEDIUM');
        }
        scheduleRefresh();
      } else {
        scheduleRefresh();
      }
    });

    const token = localStorage.getItem('aegisops_token') || undefined;
    emergencyStompClient.connect(token, activeRole === 'ADMIN');
    if (activeZone) {
      emergencyStompClient.subscribeZone(activeZone);
    }

    return () => {
      unsubStatus();
      unsubEvents();
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, [activeZone, activeRole, scheduleRefresh]);

  const unreadAlertCount = useMemo(() => {
    try {
      const readSet = new Set(JSON.parse(localStorage.getItem('aegisops_read_alerts') || '[]'));
      return alerts.filter((a) => !readSet.has(a.id)).length;
    } catch {
      return alerts.length;
    }
  }, [alerts]);

  const [globalToast, setGlobalToast] = useState<string | null>(null);

  const showGlobalToast = (msg: string) => {
    setGlobalToast(msg);
    setTimeout(() => setGlobalToast(null), 4000);
  };

  const handleSyncExternalFeeds = async () => {
    setIsSyncingFeeds(true);
    try {
      await syncExternalFeeds();
      await loadAllData();
      showGlobalToast('External disaster feeds synchronized.');
    } catch (err: any) {
      showGlobalToast(`Sync notice: ${err.message}`);
    } finally {
      setIsSyncingFeeds(false);
    }
  };

  const activeIncidents = useMemo(
    () => incidents.filter((i) => i.status !== 'RESOLVED' && i.status !== 'CANCELLED' && i.status !== 'CLOSED'),
    [incidents]
  );

  const criticalCount = useMemo(
    () =>
      incidents.filter(
        (i) => i.severityLabel === 'CRITICAL' && i.status !== 'RESOLVED' && i.status !== 'CLOSED'
      ).length,
    [incidents]
  );

  const totalActiveCount = useMemo(
    () => incidents.filter((i) => i.status !== 'RESOLVED' && i.status !== 'CLOSED').length,
    [incidents]
  );

  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadAllData();
    } finally {
      setIsRefreshing(false);
    }
  };

  const [mobileDashboardTab, setMobileDashboardTab] = useState<'map' | 'queue' | 'split'>(() => {
    return typeof window !== 'undefined' && window.innerWidth <= 1024 ? 'map' : 'split';
  });

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 1024 && mobileDashboardTab !== 'split') {
        setMobileDashboardTab('split');
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [mobileDashboardTab]);

  const handleSelectIncidentMobile = (inc: Incident) => {
    setSelectedIncident(inc);
    if (window.innerWidth <= 1024 && mobileDashboardTab === 'queue') {
      setMobileDashboardTab('map');
    }
  };

  const isStaffUser =
    activeRole === 'ADMIN' || activeRole === 'DISPATCHER' || activeRole === 'FIELD_RESPONDER';

  const [adminProfileTrigger, setAdminProfileTrigger] = useState(0);

  const handleSignOut = useCallback(() => {
    localStorage.removeItem('aegisops_token');
    localStorage.removeItem('aegisops_user');
    setIncidents([]);
    setSelectedIncident(null);
    setIsAuthenticated(false);
    setGuestSkippedLogin(false);
    setOperationalMode('LIVE');
    setActiveRole('CITIZEN');
    setCurrentUser({ username: 'guest_citizen', fullName: 'Guest Citizen', role: 'CITIZEN', zoneId: 'zone-ndma-in' });
    setActiveView('dashboard');
    emergencyStompClient.disconnect();
  }, []);

  const handleOpenProfile = useCallback(() => {
    if (activeRole === 'ADMIN') {
      setActiveView('admin');
      setAdminProfileTrigger((n) => n + 1);
    } else {
      setActiveView('profile');
    }
  }, [activeRole]);

  if (!isAuthenticated && !guestSkippedLogin) {
    return (
      <LoginPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onSkipLogin={() => {
          try {
            sessionStorage.setItem('aegisops_skip_login', 'true');
          } catch {}
          setGuestSkippedLogin(true);
          setActiveRole('CITIZEN');
        }}
        onLoginSuccess={(user, token) => {
          try {
            sessionStorage.removeItem('aegisops_skip_login');
          } catch {}
          setCurrentUser(user);
          setActiveRole(user.role);
          if (user.zoneId) setActiveZone(user.zoneId);
          if (token) {
            localStorage.setItem('aegisops_token', token);
            localStorage.setItem('aegisops_user', JSON.stringify(user));
            setIsAuthenticated(true);
            setGuestSkippedLogin(false);
            setActiveView(user.role === 'ADMIN' ? 'admin' : 'dashboard');
            emergencyStompClient.disconnect();
            emergencyStompClient.connect(token, user.role === 'ADMIN');
          }
          loadAllData(user.role);
        }}
      />
    );
  }

  if (!isAuthenticated && guestSkippedLogin) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <MinimalGuestDashboard
          onOpenReportModal={() => setShowReportModal(true)}
          onGoToLogin={() => {
            try {
              sessionStorage.removeItem('aegisops_skip_login');
            } catch {}
            setGuestSkippedLogin(false);
          }}
          theme={theme}
          onToggleTheme={toggleTheme}
          audioMuted={audioMuted}
          setAudioMuted={handleToggleMute}
        />
        {showReportModal && (
          <CitizenReportingModal
            currentUser={currentUser}
            onClose={() => setShowReportModal(false)}
            onReportSubmitted={() => {
              loadAllData();
            }}
          />
        )}

        {showTrackModal && <TrackReportModal onClose={() => setShowTrackModal(false)} />}
      </Suspense>
    );
  }

  return (
    <div
      className={`sidebar-layout ${sidebarCollapsed ? 'is-collapsed' : ''} ${
        operationalMode === 'SIMULATION' ? 'has-drill' : ''
      }`}
    >
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeRole={activeRole}
        currentUser={currentUser}
        activeZone={activeZone}
        setActiveZone={setActiveZone}
        wsConnected={wsConnected}
        criticalCount={criticalCount}
        totalActiveCount={totalActiveCount}
        unreadAlertCount={unreadAlertCount}
        audioMuted={audioMuted}
        setAudioMuted={handleToggleMute}
        theme={theme}
        onToggleTheme={toggleTheme}
        operationalMode={operationalMode}
        setOperationalMode={setOperationalMode}
        activeView={activeView}
        setActiveView={setActiveView}
        onOpenAlertCenter={() => setShowAlertCenter(true)}
        onOpenReportModal={() => setShowReportModal(true)}
        onOpenTrackModal={() => setShowTrackModal(true)}
        onOpenSimulationModal={() => setShowSimulationModal(true)}
        onOpenAuditModal={() => setShowAuditModal(true)}
        onOpenBroadcastModal={() => setShowBroadcastModal(true)}
        onOpenMetricsModal={() => setShowMetricsModal(true)}
        onOpenAuthModal={() => setShowAuthModal(true)}
        onOpenProfile={handleOpenProfile}
        onSignOut={handleSignOut}
        onOpenFeedsModal={() => setShowFeedsModal(true)}
        isSyncingFeeds={isSyncingFeeds}
        onSyncExternalFeeds={handleSyncExternalFeeds}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
      />

      {/* Main Content */}
      <div className="sidebar-main-content">
        <div className="india-tricolor-strip" />
        {/* Global Toast */}
        {globalToast && (
          <div
            className="toast-notification"
            style={{
              position: 'fixed',
              top: 14,
              right: 14,
              zIndex: 9999,
              padding: '9px 14px',
              fontSize: 12,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              maxWidth: 340
            }}
          >
            <span style={{ flex: 1 }}>{globalToast}</span>
            <button
              onClick={() => setGlobalToast(null)}
              className="btn-icon"
              style={{ width: 22, height: 22 }}
              aria-label="Dismiss notification"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Simulation Drill Banner */}
        {operationalMode === 'SIMULATION' && (
          <div className="drill-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <span className="badge badge-saffron" style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>
                DRILL MODE
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                Training Exercise Sandbox
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
              <button
                onClick={() => setShowSimulationModal(true)}
                className="btn btn-saffron"
                style={{ fontSize: 11, padding: '4px 10px', height: 28 }}
              >
                <Zap size={12} />
                <span>Inject Scenario</span>
              </button>
              <button
                onClick={async () => {
                  try {
                    await clearSimulationDrill();
                    await loadAllData();
                    showGlobalToast('Drill data cleared.');
                  } catch (e: any) {
                    showGlobalToast(`Clear notice: ${e.message}`);
                  }
                }}
                className="btn btn-secondary"
                style={{ fontSize: 11, padding: '4px 10px', height: 28, color: 'var(--status-critical)' }}
              >
                <Trash2 size={12} />
                <span>Clear</span>
              </button>
              <button
                onClick={() => setOperationalMode('LIVE')}
                className="btn btn-secondary"
                style={{ fontSize: 11, padding: '4px 10px', height: 28 }}
              >
                <ArrowLeft size={12} />
                <span>Live Ops</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <main className="main-workspace">
          <div
            key={activeView}
            className="view-transition-enter"
            style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}
          >
            {activeView === 'dashboard' && (
              <div className="dashboard-shell">
                {/* Compact / Tablet / Mobile View Switcher */}
                <div className="dashboard-view-switcher">
                  <div className="segmented-control" style={{ width: '100%' }}>
                    <button
                      onClick={() => setMobileDashboardTab('map')}
                      className={`segmented-btn ${mobileDashboardTab === 'map' ? 'active' : ''}`}
                      style={{ flex: 1 }}
                    >
                      <Map size={13} />
                      <span>Map</span>
                    </button>
                    <button
                      onClick={() => setMobileDashboardTab('queue')}
                      className={`segmented-btn ${mobileDashboardTab === 'queue' ? 'active' : ''}`}
                      style={{ flex: 1 }}
                    >
                      <List size={13} />
                      <span>
                        {activeRole === 'ADMIN'
                          ? `Queue (${activeIncidents.length})`
                          : `Alerts (${alerts.length})`}
                      </span>
                    </button>
                    <button
                      onClick={() => setMobileDashboardTab('split')}
                      className={`segmented-btn ${mobileDashboardTab === 'split' ? 'active' : ''}`}
                      style={{ flex: 1 }}
                    >
                      <Columns2 size={13} />
                      <span>Split</span>
                    </button>
                  </div>
                </div>

                <div className={`dashboard-grid mobile-tab-${mobileDashboardTab}`}>
                  {/* Left: GIS Map */}
                  <div className="mobile-map-container">
                    <Suspense fallback={<ViewLoadingFallback />}>
                      <LiveMap
                        incidents={activeRole === 'ADMIN' ? activeIncidents : []}
                        resources={resources}
                        hospitals={hospitals}
                        predictions={predictions}
                        zones={zones}
                        selectedIncident={activeRole === 'ADMIN' ? selectedIncident : null}
                        onSelectIncident={activeRole === 'ADMIN' ? handleSelectIncidentMobile : () => {}}
                        activeZone={activeZone}
                        theme={theme}
                      />
                    </Suspense>
                  </div>

                  {/* Right: Admin Incident Queue OR Citizen Quick Help & Live Advisories (No Citizen access to reports) */}
                  <div className="mobile-queue-container">
                    {activeRole === 'ADMIN' ? (
                      <IncidentQueue
                        incidents={activeIncidents}
                        selectedIncident={selectedIncident}
                        onSelectIncident={handleSelectIncidentMobile}
                        onOpenDispatch={(inc) => setSelectedIncident(inc)}
                        canDispatch={isStaffUser}
                        onRefresh={handleManualRefresh}
                        isRefreshing={isRefreshing}
                      />
                    ) : (
                    <div className="panel" style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                      <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                          Citizen Safety &amp; Advisories
                        </span>
                        <span className="badge badge-info" style={{ fontSize: 10 }}>{alerts.length} Live</span>
                      </div>

                      <div style={{ padding: 14, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
                        <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, borderLeft: '3px solid var(--tiranga-saffron)' }}>
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                            Emergency Actions
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                            Submitted emergency reports go directly to NDMA/SDMA administrators for verification &amp; dispatch. Use your tracking code to check ticket progress.
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button onClick={() => setShowReportModal(true)} className="btn btn-saffron" style={{ flex: '1 1 130px', fontSize: 12 }}>
                              + Report Incident
                            </button>
                            <button onClick={() => setShowTrackModal(true)} className="btn btn-secondary" style={{ flex: '1 1 130px', fontSize: 12 }}>
                              Track My Report
                            </button>
                          </div>
                        </div>

                        <div className="card" style={{ padding: 12 }}>
                          <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--tiranga-green)', textTransform: 'uppercase', marginBottom: 8 }}>
                            Official India Emergency Helplines
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6, fontSize: 11.5 }}>
                            {[
                              { num: '112', label: 'National Emergency' },
                              { num: '108', label: 'Ambulance / EMS' },
                              { num: '101', label: 'Fire & Rescue' },
                              { num: '1078', label: 'NDMA Disaster Cell' }
                            ].map((h) => (
                              <a
                                key={h.num}
                                href={`tel:${h.num}`}
                                style={{ padding: '7px 9px', borderRadius: 6, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', textDecoration: 'none' }}
                              >
                                <div className="num-tabular" style={{ fontSize: 14, fontWeight: 700, color: 'var(--tiranga-saffron-dark)' }}>{h.num}</div>
                                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{h.label}</div>
                              </a>
                            ))}
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                            Live Official Bulletins &amp; Hazard Feeds
                          </div>
                          {alerts.length === 0 ? (
                            <div style={{ padding: 16, textAlign: 'center', fontSize: 11.5, color: 'var(--text-muted)', background: 'var(--bg-surface)', borderRadius: 6, border: '1px dashed var(--border-subtle)' }}>
                              No active hazard alerts right now.
                            </div>
                          ) : (
                            alerts.slice(0, 10).map((a) => (
                              <div key={a.id} className="card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                  <span className={`badge ${a.severity === 'CRITICAL' ? 'badge-critical' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                                    {a.severity || 'ALERT'}
                                  </span>
                                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{a.sourceFeed || 'NDMA'}</span>
                                </div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                                  {a.title}
                                </div>
                                {a.summary && (
                                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                                    {a.summary.length > 140 ? a.summary.slice(0, 140) + '...' : a.summary}
                                  </div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

            <Suspense fallback={<ViewLoadingFallback />}>
              {activeView === 'admin' && activeRole === 'ADMIN' && (
                <AdminDashboard
                  incidents={incidents}
                  resources={resources}
                  currentUser={currentUser}
                  openProfileTrigger={adminProfileTrigger}
                  onDataUpdated={loadAllData}
                  onSelectIncident={(inc) => setSelectedIncident(inc)}
                  onOpenBroadcast={() => setShowBroadcastModal(true)}
                  onProfileUpdated={(updated) => {
                    setCurrentUser(updated);
                    if (updated?.zoneId) setActiveZone(updated.zoneId);
                  }}
                  onSignOut={handleSignOut}
                />
              )}

              {activeView === 'profile' && isAuthenticated && (
                <div style={{ maxWidth: 780, width: '100%', margin: '12px auto', padding: '0 4px' }}>
                  <ProfilePanel
                    user={currentUser}
                    variant={activeRole === 'ADMIN' ? 'ADMIN' : 'USER'}
                    onProfileUpdated={(updated) => {
                      setCurrentUser(updated);
                      if (updated?.zoneId) setActiveZone(updated.zoneId);
                    }}
                    onSignOut={handleSignOut}
                  />
                </div>
              )}

              {activeView === 'responder' && isStaffUser && (
                <ResponderView resources={resources} incidents={incidents} onStatusUpdated={loadAllData} />
              )}

              {activeView === 'hospital' && (
                <HospitalTriagePanel hospitals={hospitals} onCapacityUpdated={loadAllData} />
              )}

              {activeView === 'command' && isStaffUser && <StateNationalRollup />}
            </Suspense>
          </div>
        </main>

        {/* Modals & Drawers */}
        <Suspense fallback={null}>
          {selectedIncident && activeRole === 'ADMIN' && (
            <IncidentDetailModal
              incident={selectedIncident}
              currentUser={currentUser}
              onClose={() => setSelectedIncident(null)}
              onIncidentUpdated={(updated) => {
                setSelectedIncident(updated);
                loadAllData();
              }}
            />
          )}

          {showReportModal && activeRole !== 'ADMIN' && (
            <CitizenReportingModal
              currentUser={currentUser}
              onClose={() => setShowReportModal(false)}
              onReportSubmitted={() => {
                loadAllData();
              }}
            />
          )}

          {showTrackModal && <TrackReportModal onClose={() => setShowTrackModal(false)} />}

          {showSimulationModal && isStaffUser && (
            <PredictionSimulationModal
              onClose={() => setShowSimulationModal(false)}
              onSimulationCompleted={loadAllData}
            />
          )}

          {showBroadcastModal && isStaffUser && <BroadcastModal onClose={() => setShowBroadcastModal(false)} />}

          {showAuditModal && isStaffUser && <AuditLogModal onClose={() => setShowAuditModal(false)} />}

          {showMetricsModal && isStaffUser && <MetricsHealthModal onClose={() => setShowMetricsModal(false)} />}

          {showFeedsModal && (
            <LiveDisasterFeedsModal onClose={() => setShowFeedsModal(false)} activeZone={activeZone} />
          )}

          {showAuthModal && (
            <AuthModal
              currentUser={currentUser}
              onClose={() => setShowAuthModal(false)}
              onLoginSuccess={(user, token) => {
                setCurrentUser(user);
                setActiveRole(user.role);
                if (user.zoneId) setActiveZone(user.zoneId);
                if (token) {
                  localStorage.setItem('aegisops_token', token);
                  localStorage.setItem('aegisops_user', JSON.stringify(user));
                  setIsAuthenticated(true);
                  emergencyStompClient.disconnect();
                  emergencyStompClient.connect(token, user.role === 'ADMIN');
                  if (user.role === 'ADMIN') {
                    setActiveView('admin');
                  } else {
                    setActiveView('dashboard');
                  }
                  loadAllData(user.role);
                } else {
                  localStorage.removeItem('aegisops_token');
                  localStorage.removeItem('aegisops_user');
                  setIncidents([]);
                  setSelectedIncident(null);
                  setIsAuthenticated(false);
                  setGuestSkippedLogin(false);
                  setOperationalMode('LIVE');
                  setActiveView('dashboard');
                  emergencyStompClient.disconnect();
                  loadAllData('CITIZEN');
                }
              }}
            />
          )}

          <AlertCenterDrawer
            isOpen={showAlertCenter}
            onClose={() => setShowAlertCenter(false)}
            alerts={alerts}
            onSelectAlert={(alert) => {
              setShowAlertCenter(false);
              const found = incidents.find((i) => i.id === alert.id || i.zoneId === alert.zoneId);
              if (found) setSelectedIncident(found);
            }}
          />
        </Suspense>
      </div>
    </div>
  );
};

export default App;
