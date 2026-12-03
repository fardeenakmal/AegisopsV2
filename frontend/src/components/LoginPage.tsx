import React, { useState } from 'react';
import {
  User,
  Key,
  LogIn,
  UserPlus,
  Mail,
  Phone,
  AlertTriangle,
  ArrowRight,
  Loader2,
  ShieldCheck,
  Sun,
  Moon
} from 'lucide-react';
import { loginUser, registerCitizen } from '../services/api';

interface LoginPageProps {
  onLoginSuccess: (user: any, token: string) => void;
  onSkipLogin: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginSuccess,
  onSkipLogin,
  theme,
  onToggleTheme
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
    if (!identifier.trim() || !password) {
      setSignInError('Please enter your username/email and password.');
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
    } catch (err: any) {
      setSignInError(err.message || 'Sign in failed. Verify your credentials.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regFullName.trim()) {
      setRegError('Full name is required.');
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
        role: 'PUBLIC'
      });
      onLoginSuccess(data.user, data.token);
    } catch (err: any) {
      setRegError(err.message || 'Registration failed.');
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-app)',
        color: 'var(--text-primary)'
      }}
    >
      <div className="india-tricolor-strip" />

      {/* Top Header */}
      <header
        style={{
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img
            src="/aegisops-logo.jpg"
            alt="AegisOps Bharat"
            style={{ width: 34, height: 34, borderRadius: 7, objectFit: 'cover', border: '1px solid var(--border-default)' }}
          />
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>AegisOps Bharat</span>
              <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, background: 'var(--tiranga-saffron-bg)', color: 'var(--tiranga-saffron-dark)', border: '1px solid var(--tiranga-saffron-border)', fontWeight: 600 }}>
                INDIA
              </span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              National Disaster Intelligence &amp; Citizen Coordination Portal
            </div>
          </div>
        </div>

        <button onClick={onToggleTheme} className="btn-icon" aria-label="Toggle theme" title="Switch theme">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </header>

      {/* Main Centered Auth Card */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px'
        }}
      >
        <div style={{ width: '100%', maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            className="card"
            style={{
              padding: 0,
              overflow: 'hidden',
              borderTop: '3px solid var(--tiranga-saffron-dark)'
            }}
          >
            {/* Brand Banner */}
            <div
              style={{
                padding: '18px 22px 14px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                background: 'var(--bg-subtle)'
              }}
            >
              <img
                src="/aegisops-logo.jpg"
                alt="AegisOps Emblem"
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 10,
                  objectFit: 'cover',
                  border: '1px solid var(--border-default)',
                  flexShrink: 0
                }}
              />
              <div>
                <h1 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                  Portal Authentication
                </h1>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0', lineHeight: 1.4 }}>
                  Sign in as Citizen or Administrator to unlock full features, or skip login for urgent emergency reporting.
                </p>
              </div>
            </div>

            <div style={{ padding: '14px 22px 0' }}>
              <div className="segmented-control" style={{ width: '100%' }}>
                <button
                  type="button"
                  onClick={() => setActiveTab('signin')}
                  className={`segmented-btn ${activeTab === 'signin' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className={`segmented-btn ${activeTab === 'register' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                >
                  Register Citizen
                </button>
              </div>
            </div>

            <div style={{ padding: '16px 22px 22px' }}>
              {activeTab === 'signin' ? (
                <form onSubmit={handleSignIn} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label className="form-label">Select Login Portal</label>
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
                        style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                      >
                        <ShieldCheck size={13} />
                        <span>Admin Login</span>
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
                        fontSize: 12,
                        color: 'var(--status-critical)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <AlertTriangle size={14} />
                      <span>{signInError}</span>
                    </div>
                  )}

                  <div>
                    <label className="form-label">
                      {loginRoleMode === 'ADMIN' ? 'Admin Username or Email' : 'Citizen Username or Email'}
                    </label>
                    <div style={{ position: 'relative' }}>
                      <User size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                      <input
                        type="text"
                        required
                        placeholder={loginRoleMode === 'ADMIN' ? 'admin or admin@ndma.gov.in' : 'citizen or email'}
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

                  <button
                    type="submit"
                    disabled={isSigningIn}
                    className="btn btn-primary"
                    style={{
                      padding: '10px 16px',
                      marginTop: 4,
                      background: loginRoleMode === 'ADMIN' ? 'var(--tiranga-saffron-dark)' : '#1e3a8a',
                      borderColor: loginRoleMode === 'ADMIN' ? 'var(--tiranga-saffron-dark)' : '#1e3a8a'
                    }}
                  >
                    {isSigningIn ? (
                      <>
                        <Loader2 size={14} className="spin-anim" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <>
                        <LogIn size={14} />
                        <span>{loginRoleMode === 'ADMIN' ? 'Sign In as Administrator' : 'Sign In as Citizen'}</span>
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
                        fontSize: 12,
                        color: 'var(--status-critical)'
                      }}
                    >
                      {regError}
                    </div>
                  )}

                  <div>
                    <label className="form-label">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Your full name"
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      className="form-input"
                    />
                  </div>

                  <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>
                      <label className="form-label">Email</label>
                      <div style={{ position: 'relative' }}>
                        <Mail size={12} color="var(--text-muted)" style={{ position: 'absolute', left: 9, top: 10 }} />
                        <input
                          type="email"
                          placeholder="name@example.in"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          className="form-input"
                          style={{ paddingLeft: 28 }}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="form-label">Phone</label>
                      <div style={{ position: 'relative' }}>
                        <Phone size={12} color="var(--text-muted)" style={{ position: 'absolute', left: 9, top: 10 }} />
                        <input
                          type="text"
                          placeholder="+91-98XXXXXXXX"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          className="form-input"
                          style={{ paddingLeft: 28 }}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="form-label">Primary City / Sector</label>
                    <select value={regZoneId} onChange={(e) => setRegZoneId(e.target.value)} className="form-select">
                      <option value="zone-mh-mum">Mumbai Metro (BMC)</option>
                      <option value="zone-dl-ncr">Delhi NCR (DDMA)</option>
                      <option value="zone-ka-blr">Bengaluru Urban (BBMP)</option>
                      <option value="zone-tn-chn">Chennai Metro (GCC)</option>
                      <option value="zone-od-bbs">Odisha Coastal (OSDMA)</option>
                      <option value="zone-wb-kol">Kolkata (KMC)</option>
                    </select>
                  </div>

                  <div>
                    <label className="form-label">Password</label>
                    <input
                      type="password"
                      placeholder="Create a password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="form-input"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isRegistering}
                    className="btn btn-primary"
                    style={{ padding: '10px 16px', marginTop: 4, background: 'var(--tiranga-green)', borderColor: 'var(--tiranga-green)' }}
                  >
                    <UserPlus size={14} />
                    <span>{isRegistering ? 'Creating Account...' : 'Create Citizen Account'}</span>
                  </button>
                </form>
              )}

              {/* Skip Login Section */}
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <button
                  type="button"
                  onClick={onSkipLogin}
                  className="btn btn-secondary"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    justifyContent: 'space-between',
                    borderColor: 'var(--tiranga-green-border)',
                    fontWeight: 600
                  }}
                >
                  <span>Skip Login — Emergency Report &amp; Vital India Info</span>
                  <ArrowRight size={14} color="var(--tiranga-green)" />
                </button>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
                  No account required to report an urgent emergency or check India alerts &amp; helplines.
                </div>
              </div>
            </div>
          </div>

          {/* Emergency Direct Helplines Footer */}
          <div
            className="card"
            style={{
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              fontSize: 11.5,
              borderLeft: '3px solid var(--tiranga-green)'
            }}
          >
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>India National Helplines:</span>
            <span className="num-tabular" style={{ color: 'var(--text-secondary)' }}>
              Emergency <b>112</b> • Ambulance <b>108</b> • Fire <b>101</b> • NDMA <b>1078</b>
            </span>
          </div>
        </div>
      </main>
    </div>
  );
};
