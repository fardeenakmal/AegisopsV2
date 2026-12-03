import React, { useState } from 'react';
import {
  X,
  Lock,
  User,
  Key,
  UserPlus,
  LogIn,
  Phone,
  Mail,
  Loader2,
  LogOut,
  AlertTriangle
} from 'lucide-react';
import { loginUser, registerCitizen } from '../services/api';

interface AuthModalProps {
  onClose: () => void;
  onLoginSuccess: (user: any, token: string) => void;
  currentUser?: any;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  onClose,
  onLoginSuccess,
  currentUser
}) => {
  const [activeTab, setActiveTab] = useState<'signin' | 'register'>('signin');
  const [loginRoleMode, setLoginRoleMode] = useState<'CITIZEN' | 'ADMIN'>('CITIZEN');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regZoneId, setRegZoneId] = useState('zone-mh-mum');
  const [regPassword, setRegPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setSignInError('Please enter your email or username');
      return;
    }
    if (!password) {
      setSignInError('Please enter your password');
      return;
    }

    setIsSigningIn(true);
    setSignInError(null);
    try {
      const data = await loginUser({ username: identifier.trim(), password });
      if (loginRoleMode === 'ADMIN' && data?.user?.role !== 'ADMIN') {
        setSignInError('Access denied: This account does not have Administrator privileges.');
        return;
      }
      onLoginSuccess(data.user, data.token);
      onClose();
    } catch (err: any) {
      setSignInError(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regFullName.trim()) {
      setRegError('Full name is required');
      return;
    }

    setIsRegistering(true);
    setRegError(null);
    try {
      const data = await registerCitizen({
        fullName: regFullName.trim(),
        email: regEmail.trim() || undefined,
        phoneNumber: regPhone.trim() || undefined,
        zoneId: regZoneId,
        password: regPassword || undefined,
        role: 'CITIZEN'
      });

      onLoginSuccess(data.user, data.token);
      onClose();
    } catch (err: any) {
      setRegError(err.message || 'Registration failed.');
    } finally {
      setIsRegistering(false);
    }
  };

  const handleSignOut = () => {
    onLoginSuccess(
      {
        username: 'guest_citizen',
        fullName: 'Guest Citizen',
        role: 'CITIZEN',
        zoneId: 'zone-ndma-in'
      },
      ''
    );
    onClose();
  };

  const isGuest = !currentUser || currentUser.username === 'guest_citizen' || !localStorage.getItem('aegisops_token');

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Lock size={16} color="var(--text-secondary)" />
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Admin, Staff &amp; Citizen Sign In
              </h3>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                Sign in with an Administrator account to unlock the Admin Console &amp; AI Photo Forensics
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {!isGuest && currentUser && (
          <div
            style={{
              padding: '8px 18px',
              background: 'var(--bg-subtle)',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 11.5,
              gap: 8
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span style={{ color: 'var(--text-muted)' }}>Signed in:</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {currentUser.fullName}
              </span>
              <span className="badge badge-info" style={{ fontSize: 9.5 }}>
                {currentUser.role}
              </span>
            </div>
            <button onClick={handleSignOut} className="btn btn-secondary" style={{ fontSize: 11, padding: '3px 8px', color: 'var(--status-critical)' }}>
              <LogOut size={11} />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        <div style={{ padding: '12px 18px 0' }}>
          <div className="segmented-control" style={{ width: '100%' }}>
            <button
              onClick={() => setActiveTab('signin')}
              className={`segmented-btn ${activeTab === 'signin' ? 'active' : ''}`}
              style={{ flex: 1 }}
            >
              Sign In
            </button>
            <button
              onClick={() => setActiveTab('register')}
              className={`segmented-btn ${activeTab === 'register' ? 'active' : ''}`}
              style={{ flex: 1 }}
            >
              Register
            </button>
          </div>
        </div>

        <div className="modal-body">
          {activeTab === 'signin' ? (
            <form onSubmit={handleSignIn} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="form-label">Login Type</label>
                <div className="segmented-control" style={{ width: '100%' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRoleMode('CITIZEN');
                      setSignInError(null);
                    }}
                    className={`segmented-btn ${loginRoleMode === 'CITIZEN' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                  >
                    Citizen Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRoleMode('ADMIN');
                      setSignInError(null);
                    }}
                    className={`segmented-btn ${loginRoleMode === 'ADMIN' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                  >
                    Admin Login
                  </button>
                </div>
              </div>

              {signInError && (
                <div
                  style={{
                    padding: '8px 10px',
                    background: 'var(--status-critical-bg)',
                    border: '1px solid var(--status-critical-border)',
                    borderRadius: 6,
                    fontSize: 11.5,
                    color: 'var(--status-critical)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <AlertTriangle size={13} />
                  <span>{signInError}</span>
                </div>
              )}

              <div>
                <label className="form-label">
                  {loginRoleMode === 'ADMIN' ? 'Admin Email or Username' : 'Email or Username'}
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                  <input
                    type="text"
                    required
                    placeholder={loginRoleMode === 'ADMIN' ? 'admin or admin@ndma.gov.in' : 'username or email'}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: 30 }}
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <Key size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                  <input
                    type="password"
                    required
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: 30 }}
                  />
                </div>
              </div>

              <button type="submit" disabled={isSigningIn} className="btn btn-primary" style={{ padding: '10px 16px', marginTop: 4 }}>
                {isSigningIn ? (
                  <>
                    <Loader2 size={14} className="spin-anim" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <LogIn size={14} />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {regError && (
                <div
                  style={{
                    padding: '8px 10px',
                    background: 'var(--status-critical-bg)',
                    border: '1px solid var(--status-critical-border)',
                    borderRadius: 6,
                    fontSize: 11.5,
                    color: 'var(--status-critical)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <AlertTriangle size={13} />
                  <span>{regError}</span>
                </div>
              )}

              <div>
                <label className="form-label">Full Name *</label>
                <div style={{ position: 'relative' }}>
                  <User size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                  <input
                    type="text"
                    required
                    placeholder="Full name"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: 30 }}
                  />
                </div>
              </div>

              <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label className="form-label">Phone</label>
                  <div style={{ position: 'relative' }}>
                    <Phone size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                    <input
                      type="tel"
                      placeholder="+91 9876543210"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className="form-input num-tabular"
                      style={{ paddingLeft: 30 }}
                    />
                  </div>
                </div>

                <div>
                  <label className="form-label">Sector</label>
                  <select value={regZoneId} onChange={(e) => setRegZoneId(e.target.value)} className="form-select">
                    <option value="zone-mh-mum">Mumbai Metro</option>
                    <option value="zone-dl-ncr">Delhi NCR</option>
                    <option value="zone-ka-blr">Bengaluru</option>
                    <option value="zone-tn-chn">Chennai</option>
                    <option value="zone-od-bbs">Odisha Coastal</option>
                    <option value="zone-wb-kol">Kolkata</option>
                    <option value="zone-ndma-in">All India</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label">Email</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                  <input
                    type="email"
                    placeholder="name@example.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: 30 }}
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <Key size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                  <input
                    type="password"
                    placeholder="Create password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: 30 }}
                  />
                </div>
              </div>

              <button type="submit" disabled={isRegistering} className="btn btn-primary" style={{ padding: '10px 16px', marginTop: 4 }}>
                {isRegistering ? (
                  <>
                    <Loader2 size={14} className="spin-anim" />
                    <span>Registering...</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={14} />
                    <span>Create Account</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
