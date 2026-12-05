import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Activity,
  Radio,
  Globe,
  Building2,
  Plus,
  RefreshCw,
  Volume2,
  VolumeX,
  FileText,
  UserCheck,
  Sliders,
  Sun,
  Moon,
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Wifi,
  WifiOff,
  Rss,
  Search,
  LogOut
} from 'lucide-react';
import { UserRole } from '../types';
import { OfflineIndicator } from './OfflineIndicator';

interface SidebarProps {
  activeRole: UserRole;
  currentUser: any;
  activeZone: string;
  setActiveZone: (zone: string) => void;
  wsConnected: boolean;
  criticalCount: number;
  totalActiveCount: number;
  unreadAlertCount: number;
  audioMuted: boolean;
  setAudioMuted: (muted: boolean) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  operationalMode: 'LIVE' | 'SIMULATION';
  setOperationalMode: (mode: 'LIVE' | 'SIMULATION') => void;
  activeView: string;
  setActiveView: (view: 'admin' | 'dashboard' | 'responder' | 'hospital' | 'command' | 'profile') => void;
  onOpenAlertCenter: () => void;
  onOpenReportModal: () => void;
  onOpenTrackModal: () => void;
  onOpenSimulationModal: () => void;
  onOpenAuditModal: () => void;
  onOpenBroadcastModal: () => void;
  onOpenMetricsModal: () => void;
  onOpenAuthModal: () => void;
  onOpenProfile?: () => void;
  onSignOut?: () => void;
  onOpenFeedsModal: () => void;
  isSyncingFeeds: boolean;
  onSyncExternalFeeds: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const ZONES = [
  { value: 'zone-ndma-in', label: 'All India', short: 'IND' },
  { value: 'zone-mh-mum', label: 'Mumbai Metro', short: 'MUM' },
  { value: 'zone-dl-ncr', label: 'Delhi NCR', short: 'DEL' },
  { value: 'zone-ka-blr', label: 'Bengaluru', short: 'BLR' },
  { value: 'zone-tn-chn', label: 'Chennai', short: 'CHN' },
  { value: 'zone-od-bbs', label: 'Odisha Coastal', short: 'ORI' },
  { value: 'zone-wb-kol', label: 'Kolkata', short: 'KOL' }
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeRole,
  currentUser,
  activeZone,
  setActiveZone,
  wsConnected,
  criticalCount,
  totalActiveCount,
  unreadAlertCount,
  audioMuted,
  setAudioMuted,
  theme,
  onToggleTheme,
  operationalMode,
  setOperationalMode,
  activeView,
  setActiveView,
  onOpenAlertCenter,
  onOpenReportModal,
  onOpenTrackModal,
  onOpenSimulationModal,
  onOpenAuditModal,
  onOpenBroadcastModal,
  onOpenMetricsModal,
  onOpenAuthModal,
  onOpenProfile,
  onSignOut,
  onOpenFeedsModal,
  isSyncingFeeds,
  onSyncExternalFeeds,
  collapsed,
  onToggleCollapse
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handle = () => {
      if (window.innerWidth > 768) setMobileOpen(false);
    };
    window.addEventListener('resize', handle);
    return () => window.removeEventListener('resize', handle);
  }, []);

  const handleNav = (view: 'admin' | 'dashboard' | 'responder' | 'hospital' | 'command' | 'profile') => {
    setActiveView(view);
    setMobileOpen(false);
  };

  const handleAction = (fn: () => void) => {
    fn();
    setMobileOpen(false);
  };

  const isLive = operationalMode === 'LIVE';
  const isAdmin = activeRole === 'ADMIN';
  const isStaff = isAdmin || activeRole === 'DISPATCHER' || activeRole === 'FIELD_RESPONDER';
  const isSignedIn = Boolean(currentUser && currentUser.username !== 'guest_citizen' && localStorage.getItem('aegisops_token'));

  const navItems: ReadonlyArray<{ id: 'admin' | 'dashboard' | 'hospital' | 'responder' | 'command' | 'profile'; label: string; mobileLabel?: string; icon: React.ReactNode; badge: number | null }> = isAdmin
    ? [
        { id: 'admin', label: 'Admin Console', mobileLabel: 'Admin', icon: <ShieldCheck size={16} />, badge: null },
        { id: 'dashboard', label: 'War Room', mobileLabel: 'War Room', icon: <Activity size={16} />, badge: criticalCount > 0 ? criticalCount : null },
        { id: 'hospital', label: 'Hospitals', mobileLabel: 'Hospitals', icon: <Building2 size={16} />, badge: null },
        { id: 'responder', label: 'Fleet Units', mobileLabel: 'Fleet', icon: <Radio size={16} />, badge: null },
        { id: 'command', label: 'National HQ', mobileLabel: 'HQ', icon: <Globe size={16} />, badge: null }
      ]
    : isStaff
    ? [
        { id: 'dashboard', label: 'War Room', icon: <Activity size={16} />, badge: criticalCount > 0 ? criticalCount : null },
        { id: 'hospital', label: 'Hospitals', icon: <Building2 size={16} />, badge: null },
        { id: 'responder', label: 'Fleet Units', mobileLabel: 'Fleet', icon: <Radio size={16} />, badge: null },
        { id: 'command', label: 'National HQ', mobileLabel: 'HQ', icon: <Globe size={16} />, badge: null },
        ...(isSignedIn ? [{ id: 'profile' as const, label: 'User Profile', mobileLabel: 'Profile', icon: <UserCheck size={16} />, badge: null }] : [])
      ]
    : [
        { id: 'dashboard', label: 'War Room', icon: <Activity size={16} />, badge: criticalCount > 0 ? criticalCount : null },
        { id: 'hospital', label: 'Hospitals', icon: <Building2 size={16} />, badge: null },
        ...(isSignedIn ? [{ id: 'profile' as const, label: 'User Profile', mobileLabel: 'Profile', icon: <UserCheck size={16} />, badge: null }] : [])
      ];

  const toolItems = isStaff
    ? [
        { icon: <Radio size={15} />, label: 'Live Feeds', action: onOpenFeedsModal },
        { icon: <Activity size={15} />, label: 'System Health', action: onOpenMetricsModal },
        { icon: <Sliders size={15} />, label: 'Simulation', action: onOpenSimulationModal },
        { icon: <Rss size={15} />, label: 'CAP Broadcast', action: onOpenBroadcastModal },
        { icon: <FileText size={15} />, label: 'Audit Logs', action: onOpenAuditModal }
      ]
    : [
        { icon: <Radio size={15} />, label: 'Live Feeds', action: onOpenFeedsModal }
      ];

  const currentZoneLabel = ZONES.find((z) => z.value === activeZone)?.label || 'All India';
  const currentZoneShort = ZONES.find((z) => z.value === activeZone)?.short || 'IND';

  const renderContent = (isMobileDrawer = false) => {
    const isCollapsed = !isMobileDrawer && collapsed;

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          overflowY: 'auto',
          overflowX: 'hidden',
          width: '100%'
        }}
      >
        {/* Brand Header (Desktop) */}
        {!isMobileDrawer && (
          <div
            style={{
              padding: isCollapsed ? '10px 6px' : '12px 12px',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              flexShrink: 0,
              minHeight: 50
            }}
          >
            {!isCollapsed ? (
              <>
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                  onClick={() => handleNav('dashboard')}
                  title="AegisOps Bharat"
                >
                  <img
                    src="/aegisops-logo.jpg"
                    alt="AegisOps Bharat"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      objectFit: 'cover',
                      border: '1px solid var(--border-default)',
                      flexShrink: 0
                    }}
                  />
                  <div style={{ lineHeight: 1.15 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                      AegisOps
                    </div>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--tiranga-saffron-dark)' }}>
                      Bharat Command
                    </div>
                  </div>
                </div>

                <button
                  onClick={onToggleCollapse}
                  className="sidebar-collapse-btn"
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                >
                  <ChevronLeft size={14} />
                </button>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <button
                  onClick={() => handleNav('dashboard')}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    padding: 0,
                    overflow: 'hidden',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                  title="AegisOps Bharat"
                >
                  <img src="/aegisops-logo.jpg" alt="AegisOps" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
                <button
                  onClick={onToggleCollapse}
                  className="sidebar-collapse-btn"
                  title="Expand sidebar"
                  aria-label="Expand sidebar"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Mode & Sector Controls */}
        <div
          style={{
            padding: isCollapsed ? '8px 6px' : '10px 10px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            flexShrink: 0
          }}
        >
          {isCollapsed ? (
            <>
              <button
                onClick={() => setOperationalMode(isLive ? 'SIMULATION' : 'LIVE')}
                title={`Mode: ${operationalMode} (click to toggle)`}
                className="btn-icon"
                style={{
                  width: 34,
                  height: 28,
                  margin: '0 auto',
                  border: '1px solid var(--border-default)',
                  background: 'var(--bg-input)'
                }}
              >
                <span className={`pulse-dot ${isLive ? 'green' : 'saffron'}`} />
              </button>
              <button
                onClick={onToggleCollapse}
                title={`Sector: ${currentZoneLabel}`}
                style={{
                  width: 34,
                  height: 26,
                  margin: '0 auto',
                  borderRadius: 6,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-default)',
                  fontSize: 10,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  fontFamily: 'var(--font-mono)',
                  cursor: 'pointer'
                }}
              >
                {currentZoneShort}
              </button>
            </>
          ) : (
            <>
              {isStaff && (
                <div className="mode-switcher" style={{ width: '100%', display: 'flex' }}>
                  <button
                    onClick={() => setOperationalMode('LIVE')}
                    className={`mode-btn ${isLive ? 'active-live' : ''}`}
                    style={{ flex: 1 }}
                  >
                    <span className="pulse-dot green" />
                    <span>Live Ops</span>
                  </button>
                  <button
                    onClick={() => setOperationalMode('SIMULATION')}
                    className={`mode-btn ${!isLive ? 'active-sim' : ''}`}
                    style={{ flex: 1 }}
                  >
                    <span className="pulse-dot saffron" />
                    <span>Drill</span>
                  </button>
                </div>
              )}

              <select
                value={activeZone}
                onChange={(e) => setActiveZone(e.target.value)}
                className="form-select"
                style={{ fontSize: 12, fontWeight: 500, height: 32, padding: '4px 8px' }}
                aria-label="Operational Sector"
              >
                {ZONES.map((z) => (
                  <option key={z.value} value={z.value}>
                    {z.label}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        {/* Navigation & Tools */}
        <div style={{ flex: 1, overflowY: 'auto', padding: isCollapsed ? '8px 6px' : '10px 8px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Primary Views */}
          <div>
            {!isCollapsed && (
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 8px 6px' }}>
                Operations
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {navItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id as any)}
                    title={isCollapsed ? item.label : undefined}
                    className={`sidebar-nav-btn ${isActive ? 'active' : ''} ${isCollapsed ? 'collapsed' : ''}`}
                  >
                    <span style={{ color: isActive ? 'var(--text-primary)' : 'var(--text-muted)', display: 'inline-flex' }}>
                      {item.icon}
                    </span>
                    {!isCollapsed && <span style={{ flex: 1 }}>{item.label}</span>}
                    {!isCollapsed && item.badge && (
                      <span className="badge badge-critical" style={{ fontSize: 10, padding: '1px 6px' }}>
                        {item.badge}
                      </span>
                    )}
                    {isCollapsed && item.badge && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 6,
                          right: 10,
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: 'var(--status-critical)'
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Actions */}
          <div>
            {!isCollapsed && (
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 8px 6px' }}>
                Actions
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {!isAdmin && (
                <button
                  onClick={() => handleAction(onOpenReportModal)}
                  title={isCollapsed ? 'Report Incident' : undefined}
                  className="btn btn-saffron"
                  style={{
                    width: '100%',
                    justifyContent: isCollapsed ? 'center' : 'flex-start',
                    padding: isCollapsed ? '7px 0' : '7px 10px',
                    fontSize: 12
                  }}
                >
                  <Plus size={15} />
                  {!isCollapsed && <span>Report Incident</span>}
                </button>
              )}

              <button
                onClick={() => handleAction(onOpenTrackModal)}
                title={isCollapsed ? 'Track Report' : undefined}
                className={`sidebar-nav-btn ${isCollapsed ? 'collapsed' : ''}`}
              >
                <Search size={15} style={{ color: 'var(--accent-cyan)' }} />
                {!isCollapsed && <span>Track Report</span>}
              </button>

              <button
                onClick={() => handleAction(onSyncExternalFeeds)}
                disabled={isSyncingFeeds}
                title={isCollapsed ? 'Sync Feeds' : undefined}
                className={`sidebar-nav-btn ${isCollapsed ? 'collapsed' : ''}`}
              >
                <RefreshCw size={15} className={isSyncingFeeds ? 'spin-anim' : ''} style={{ color: 'var(--text-muted)' }} />
                {!isCollapsed && <span>{isSyncingFeeds ? 'Syncing...' : 'Sync Feeds'}</span>}
              </button>
            </div>
          </div>

          {/* Tools */}
          <div>
            {!isCollapsed && (
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 8px 6px' }}>
                {isAdmin ? 'Admin & Command Tools' : 'Tools'}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {toolItems.map((tool) => (
                <button
                  key={tool.label}
                  onClick={() => handleAction(tool.action)}
                  title={isCollapsed ? tool.label : undefined}
                  className={`sidebar-nav-btn ${isCollapsed ? 'collapsed' : ''}`}
                >
                  <span style={{ color: 'var(--text-muted)', display: 'inline-flex' }}>{tool.icon}</span>
                  {!isCollapsed && <span style={{ flex: 1 }}>{tool.label}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div
          style={{
            borderTop: '1px solid var(--border-subtle)',
            padding: isCollapsed ? '8px 6px' : '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            flexShrink: 0,
            background: 'var(--bg-subtle)'
          }}
        >
          {!isCollapsed && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11,
                color: 'var(--text-muted)',
                padding: '2px 4px'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: wsConnected ? 'var(--status-success)' : 'var(--status-high)', fontWeight: 500 }}>
                {wsConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
                <span>{wsConnected ? 'Connected' : 'Connecting'}</span>
              </span>
              {totalActiveCount > 0 && (
                <span className="num-tabular" style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                  {totalActiveCount} active
                </span>
              )}
            </div>
          )}

          {!isCollapsed && (
            isSignedIn ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <button
                  onClick={() => handleAction(() => onOpenProfile ? onOpenProfile() : handleNav('profile'))}
                  className="sidebar-nav-btn"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '6px 8px',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-subtle)'
                  }}
                  title={isAdmin ? 'Open Admin Profile' : 'Open User Profile'}
                >
                  <UserCheck size={14} style={{ color: 'var(--text-secondary)' }} />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11.5 }}>
                    {currentUser?.fullName}
                  </span>
                  <span className="font-mono" style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
                    {currentUser?.role || 'USER'}
                  </span>
                </button>
                {onSignOut && (
                  <button
                    onClick={() => handleAction(onSignOut)}
                    className="btn-icon"
                    title="Log Out"
                    aria-label="Log Out"
                    style={{
                      width: 30,
                      height: 30,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-card)',
                      color: 'var(--status-critical)'
                    }}
                  >
                    <LogOut size={13} />
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={() => handleAction(onOpenAuthModal)}
                className="sidebar-nav-btn"
                style={{
                  padding: '6px 8px',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-card)'
                }}
                title="Sign In"
              >
                <UserCheck size={14} style={{ color: 'var(--text-secondary)' }} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11.5 }}>
                  Sign In
                </span>
                <span className="font-mono" style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
                  GUEST
                </span>
              </button>
            )
          )}

          {/* Compact Utility Row */}
          <div
            style={{
              display: 'flex',
              flexDirection: isCollapsed ? 'column' : 'row',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              gap: 4
            }}
          >
            <button
              onClick={() => handleAction(onOpenAlertCenter)}
              title="Alert Center"
              aria-label="Alert Center"
              className="btn-icon"
              style={{ position: 'relative' }}
            >
              <Bell size={15} />
              {unreadAlertCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 5,
                    right: 5,
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: 'var(--status-critical)'
                  }}
                />
              )}
            </button>

            <button
              onClick={() => setAudioMuted(!audioMuted)}
              title={audioMuted ? 'Unmute alert sound' : 'Mute alert sound'}
              aria-label="Toggle audio"
              className="btn-icon"
            >
              {audioMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>

            <button
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label="Toggle theme"
              className="btn-icon"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <OfflineIndicator compact={true} />

            {isCollapsed && (
              isSignedIn && onSignOut ? (
                <button
                  onClick={() => handleAction(onSignOut)}
                  title="Log Out"
                  aria-label="Log Out"
                  className="btn-icon"
                  style={{ color: 'var(--status-critical)' }}
                >
                  <LogOut size={15} />
                </button>
              ) : (
                <button
                  onClick={() => handleAction(onOpenAuthModal)}
                  title="Sign In"
                  aria-label="Sign In"
                  className="btn-icon"
                >
                  <UserCheck size={15} />
                </button>
              )
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className={`aegis-sidebar ${collapsed ? 'sidebar-collapsed' : 'sidebar-expanded'}`} aria-label="Main navigation">
        {renderContent(false)}
      </aside>

      {/* Mobile Top Bar */}
      <header className="mobile-top-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <button
            onClick={() => setMobileOpen(true)}
            className="btn-icon"
            aria-label="Open menu"
          >
            <Menu size={19} />
          </button>
          <div
            style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', minWidth: 0 }}
            onClick={() => handleNav('dashboard')}
          >
            <img
              src="/aegisops-logo.jpg"
              alt="AegisOps Bharat"
              style={{ width: 24, height: 24, borderRadius: 5, objectFit: 'cover', border: '1px solid var(--border-default)', flexShrink: 0 }}
            />
            <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
              AegisOps
            </span>
          </div>

          <button
            onClick={() => setMobileOpen(true)}
            className="gh-counter"
            style={{ cursor: 'pointer' }}
            title={`Sector: ${currentZoneLabel}`}
          >
            {currentZoneShort}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {criticalCount > 0 && (
            <span className="badge badge-critical" style={{ fontSize: 10 }}>
              {criticalCount}
            </span>
          )}
          {!isAdmin && (
            <button
              onClick={onOpenReportModal}
              className="btn btn-saffron"
              style={{ padding: '5px 10px', fontSize: 11.5, minHeight: 32 }}
            >
              <Plus size={13} />
              <span>Report</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1500, display: 'flex' }}>
          <div
            style={{ position: 'absolute', inset: 0, background: 'rgba(0, 0, 0, 0.55)' }}
            onClick={() => setMobileOpen(false)}
          />
          <div
            style={{
              position: 'relative',
              width: 268,
              maxWidth: '85vw',
              height: '100%',
              background: 'var(--bg-surface)',
              borderRight: '1px solid var(--border-default)',
              display: 'flex',
              flexDirection: 'column',
              zIndex: 1,
              animation: 'slideInLeft 0.18s ease-out'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 14px',
                borderBottom: '1px solid var(--border-subtle)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <img
                  src="/aegisops-logo.jpg"
                  alt="AegisOps"
                  style={{ width: 24, height: 24, borderRadius: 5, objectFit: 'cover', border: '1px solid var(--border-default)' }}
                />
                <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>AegisOps Bharat</span>
              </div>
              <button onClick={() => setMobileOpen(false)} className="btn-icon" aria-label="Close menu">
                <X size={18} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>{renderContent(true)}</div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id as any)}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                padding: '6px 4px',
                border: 'none',
                borderTop: isActive ? '2px solid var(--accent-blue)' : '2px solid transparent',
                background: 'transparent',
                color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                fontSize: 10,
                fontWeight: isActive ? 600 : 500,
                cursor: 'pointer',
                position: 'relative'
              }}
            >
              {item.icon}
              <span>{item.mobileLabel || item.label}</span>
              {item.badge && (
                <span
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 'calc(50% - 14px)',
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: 'var(--status-critical)'
                  }}
                />
              )}
            </button>
          );
        })}
        <button
          onClick={onOpenAlertCenter}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            padding: '6px 4px',
            border: 'none',
            borderTop: '2px solid transparent',
            background: 'transparent',
            color: 'var(--text-muted)',
            fontSize: 10,
            fontWeight: 500,
            cursor: 'pointer',
            position: 'relative'
          }}
        >
          <Bell size={16} />
          <span>Alerts</span>
          {unreadAlertCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 6,
                right: 'calc(50% - 14px)',
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--status-critical)'
              }}
            />
          )}
        </button>
      </nav>
    </>
  );
};
