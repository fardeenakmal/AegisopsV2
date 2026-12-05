import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { updateUserProfile } from '../services/api';
import { usePhoneVerification } from '../utils/usePhoneVerification';
import { PhoneStatusHint } from './PhoneStatusHint';

interface ProfilePanelProps {
  user: any;
  variant?: 'USER' | 'ADMIN';
  onProfileUpdated: (updatedUser: any) => void;
  onSignOut?: () => void;
  compact?: boolean;
}

const SECTOR_OPTIONS = [
  { value: 'zone-ndma-in', label: 'All India (NDMA HQ)' },
  { value: 'zone-mh-mum', label: 'Mumbai Metro (BMC)' },
  { value: 'zone-dl-ncr', label: 'Delhi NCR (DDMA)' },
  { value: 'zone-ka-blr', label: 'Bengaluru Urban (BBMP)' },
  { value: 'zone-tn-chn', label: 'Chennai Metro (GCC)' },
  { value: 'zone-od-bbs', label: 'Odisha Coastal (OSDMA)' },
  { value: 'zone-wb-kol', label: 'Kolkata (KMC)' }
];

/** Account profile panel shared across Admin Console (Admin Profile) and User account views. */
export const ProfilePanel: React.FC<ProfilePanelProps> = ({
  user,
  variant = 'USER',
  onProfileUpdated,
  onSignOut,
  compact = false
}) => {
  const isAdminProfile = variant === 'ADMIN' || user?.role === 'ADMIN';
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [zoneId, setZoneId] = useState(user?.zoneId || (isAdminProfile ? 'zone-ndma-in' : 'zone-mh-mum'));
  const [organization, setOrganization] = useState(user?.organization || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setPhoneNumber(user?.phoneNumber || '');
    setZoneId(user?.zoneId || (isAdminProfile ? 'zone-ndma-in' : 'zone-mh-mum'));
    setOrganization(user?.organization || '');
  }, [user?.id, user?.fullName, user?.phoneNumber, user?.zoneId, user?.organization, isAdminProfile]);

  const phoneCheck = usePhoneVerification(phoneNumber, Boolean(phoneNumber.trim()));

  const initials = (user?.fullName || user?.username || 'AU')
    .split(/\s+/)
    .map((p: string) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    if (fullName.trim().length < 2 || fullName.trim().length > 100) {
      setError('Full name must be between 2 and 100 characters.');
      return;
    }
    if (phoneNumber.trim() && phoneCheck.result && !phoneCheck.result.valid) {
      setError(phoneCheck.result.message);
      return;
    }

    setSaving(true);
    try {
      const res = await updateUserProfile({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        zoneId,
        organization: organization.trim() || undefined
      });
      if (res.user) {
        onProfileUpdated(res.user);
      }
      setSavedNotice('Profile updated successfully.');
      window.setTimeout(() => setSavedNotice(null), 3500);
    } catch (err: any) {
      setError(err.message || 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={compact ? '' : 'card'}
      style={{
        padding: compact ? 0 : 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        borderTop: !compact && isAdminProfile ? '3px solid var(--tiranga-saffron-dark)' : undefined
      }}
    >
      {/* Profile Identity Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          padding: compact ? '10px 12px' : '12px 14px',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 8
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 8,
              background: isAdminProfile ? 'var(--tiranga-saffron-bg)' : 'rgba(37, 99, 235, 0.14)',
              border: `1px solid ${isAdminProfile ? 'var(--tiranga-saffron-border)' : 'rgba(59, 130, 246, 0.35)'}`,
              color: isAdminProfile ? 'var(--tiranga-saffron)' : 'var(--accent-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 15,
              fontWeight: 700,
              flexShrink: 0
            }}
          >
            {initials || 'OP'}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                {user?.fullName || 'Portal Account'}
              </span>
              <span
                className={`badge ${isAdminProfile ? 'badge-warning' : 'badge-info'}`}
                style={{ fontSize: 10 }}
              >
                {isAdminProfile ? 'ADMIN PROFILE' : `${user?.role || 'CITIZEN'} PROFILE`}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
              <span className="font-mono">@{user?.username || 'user'}</span>
              {user?.email && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Mail size={11} color="var(--tiranga-green-light)" />
                  {user.email}
                </span>
              )}
            </div>
          </div>
        </div>

        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="btn btn-secondary"
            style={{ fontSize: 11.5, padding: '6px 10px', color: 'var(--status-critical)' }}
          >
            <LogOut size={12} />
            <span>Log Out</span>
          </button>
        )}
      </div>

      {/* Institutional Summary Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 8
        }}
      >
        <div style={{ padding: '8px 10px', border: '1px solid var(--border-subtle)', borderRadius: 6, background: 'var(--bg-surface)' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>ACCOUNT VERIFICATION</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--tiranga-green-light)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
            <CheckCircle2 size={12} />
            Verified Identity
          </div>
        </div>
        <div style={{ padding: '8px 10px', border: '1px solid var(--border-subtle)', borderRadius: 6, background: 'var(--bg-surface)' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>ACCESS CLEARANCE</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
            {isAdminProfile ? <ShieldCheck size={12} color="var(--tiranga-saffron)" /> : <UserCheck size={12} color="var(--accent-blue)" />}
            {isAdminProfile ? 'NDMA Command & Verification' : 'Citizen Intake & Alerts'}
          </div>
        </div>
        <div style={{ padding: '8px 10px', border: '1px solid var(--border-subtle)', borderRadius: 6, background: 'var(--bg-surface)' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>ASSIGNED SECTOR</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
            <MapPin size={12} color="var(--text-muted)" />
            {SECTOR_OPTIONS.find((s) => s.value === zoneId)?.label || zoneId}
          </div>
        </div>
      </div>

      {error && <div className="form-alert-error">{error}</div>}
      {savedNotice && (
        <div
          style={{
            padding: '8px 10px',
            borderRadius: 6,
            background: 'rgba(19, 136, 8, 0.14)',
            border: '1px solid rgba(34, 197, 94, 0.35)',
            color: 'var(--tiranga-green-light)',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          <CheckCircle2 size={13} />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Editable Details Form */}
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
          <div>
            <label className="form-label">Full Name *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="form-input"
              placeholder="Enter full name"
            />
          </div>

          <div>
            <label className="form-label">Verified Contact Phone</label>
            <div style={{ position: 'relative' }}>
              <Phone size={12} color="var(--text-muted)" style={{ position: 'absolute', left: 9, top: 10 }} />
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="form-input num-tabular"
                style={{ paddingLeft: 28 }}
                placeholder="+91 98XXXXXXXX"
              />
            </div>
            <PhoneStatusHint checking={phoneCheck.checking} result={phoneCheck.result} />
          </div>
        </div>

        <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
          <div>
            <label className="form-label">Primary Operational Sector</label>
            <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="form-select">
              {SECTOR_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label">{isAdminProfile ? 'Command Agency / Unit' : 'Organization / Affiliation'}</label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="form-input"
              placeholder={isAdminProfile ? 'NDMA / SDMA Command' : 'Citizen / Volunteer'}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary"
            style={{
              padding: '8px 16px',
              background: isAdminProfile ? 'var(--tiranga-saffron-dark)' : undefined,
              borderColor: isAdminProfile ? 'var(--tiranga-saffron-dark)' : undefined
            }}
          >
            {saving ? <Loader2 size={13} className="spin-anim" /> : <Save size={13} />}
            <span>{saving ? 'Saving...' : isAdminProfile ? 'Save Admin Profile' : 'Save User Profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
