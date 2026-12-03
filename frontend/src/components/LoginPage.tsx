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
  Moon,
  Radio,
  MapPin,
  Camera,
  PhoneCall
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
    <div className="login-page-shell">
      <div className="india-tricolor-strip" />

      {/* Top Header */}
      <header
        style={{
          padding: '12px 28px',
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

      {/* Main Full-Page Desktop Split / Mobile Centered Card */}
      <main className="login-main-area">
        <div className="login-split-container">
          {/* Desktop Only: Minimal Big Branding & Curved Civic Crest */}
          <section className="login-project-panel" aria-label="AegisOps Bharat overview">
            {/* Subtle decorative Indian tricolor curve */}
            <svg
              aria-hidden="true"
              viewBox="0 0 600 180"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                width: '100%',
                height: 150,
                pointerEvents: 'none',
                opacity: 0.16
              }}
            >
              <path d="M0,120 C160,40 420,170 600,70 L600,180 L0,180 Z" fill="#138808" />
              <path d="M0,145 C190,85 410,175 600,105 L600,180 L0,180 Z" fill="#ff9933" opacity="0.7" />
            </svg>

            <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 28, paddingTop: 6 }}>
              {/* Top Minimal Location Tag */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    color: 'var(--tiranga-saffron)',
                    textTransform: 'uppercase'
                  }}
                >
                  Republic of India • Emergency Grid
                </span>
                <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  NDMA • SDMA • 112
                </span>
              </div>

              {/* Curved Arch Text + Big Emblem + Big Branding */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                <div style={{ position: 'relative', width: 148, height: 148, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg viewBox="0 0 180 180" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
                    <defs>
                      <path id="aegisTopArc" d="M 22,92 A 68,68 0 1,1 158,92" />
                      <path id="aegisBottomArc" d="M 19,94 A 71,71 0 0,0 161,94" />
                    </defs>
                    <circle cx="90" cy="90" r="82" fill="none" stroke="rgba(255, 153, 51, 0.28)" strokeWidth="1.2" />
                    <circle cx="90" cy="90" r="54" fill="none" stroke="rgba(19, 136, 8, 0.32)" strokeWidth="1.2" />
                    <text fill="#ff9933" fontSize="10.2" fontWeight="700" letterSpacing="2.2" fontFamily="Inter, sans-serif">
                      <textPath href="#aegisTopArc" startOffset="50%" textAnchor="middle">
                        BHARAT COMMAND
                      </textPath>
                    </text>
                    <text fill="#22c55e" fontSize="9.5" fontWeight="600" letterSpacing="2" fontFamily="Inter, sans-serif">
                      <textPath href="#aegisBottomArc" startOffset="50%" textAnchor="middle">
                        RAPID RESPONSE
                      </textPath>
                    </text>
                  </svg>
                  <img
                    src="/aegisops-logo.jpg"
                    alt="AegisOps Bharat Emblem"
                    style={{
                      width: 82,
                      height: 82,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '2px solid var(--border-medium)',
                      boxShadow: '0 6px 20px rgba(0,0,0,0.28)',
                      position: 'relative',
                      zIndex: 1
                    }}
                  />
                </div>

                <div style={{ minWidth: 0 }}>
                  <h1
                    style={{
                      fontSize: 40,
                      fontWeight: 800,
                      lineHeight: 1.04,
                      letterSpacing: '-0.035em',
                      margin: 0,
                      color: 'var(--text-primary)'
                    }}
                  >
                    AegisOps{' '}
                    <span
                      style={{
                        background: 'linear-gradient(90deg, #ff9933 0%, var(--text-primary) 52%, #22c55e 100%)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent'
                      }}
                    >
                      Bharat
                    </span>
                  </h1>
                  <div
                    style={{
                      width: 96,
                      height: 3,
                      borderRadius: 2,
                      marginTop: 12,
                      background: 'linear-gradient(90deg, #ff9933 0%, #ffffff 50%, #138808 100%)'
                    }}
                  />
                  <p style={{ fontSize: 15, lineHeight: 1.55, color: 'var(--text-secondary)', margin: '14px 0 0', maxWidth: 420 }}>
                    Citizen emergency reporting, real-time disaster intelligence &amp; verified response coordination.
                  </p>
                </div>
              </div>

              {/* Minimal 3-Point Capability Row (Concise, Scannable) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                <div className="card" style={{ padding: '14px 14px', borderTop: '2px solid var(--tiranga-saffron)' }}>
                  <MapPin size={16} color="var(--tiranga-saffron)" style={{ marginBottom: 8 }} />
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Instant Intake</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>GPS, photo &amp; video</div>
                </div>

                <div className="card" style={{ padding: '14px 14px', borderTop: '2px solid var(--accent-cyan)' }}>
                  <Radio size={16} color="var(--accent-cyan)" style={{ marginBottom: 8 }} />
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Live Alerts</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>NDMA, AQI &amp; weather</div>
                </div>

                <div className="card" style={{ padding: '14px 14px', borderTop: '2px solid var(--tiranga-green)' }}>
                  <Camera size={16} color="var(--tiranga-green-light)" style={{ marginBottom: 8 }} />
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Verified Triage</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>AI check &amp; tracking</div>
                </div>
              </div>
            </div>

            {/* Clean Bottom Helplines Bar */}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                paddingTop: 16,
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                <PhoneCall size={13} color="var(--tiranga-green-light)" />
                <span>National Helplines</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', fontSize: 12.5 }}>
                <span><b className="num-tabular" style={{ color: 'var(--tiranga-saffron)' }}>112</b> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Emergency</span></span>
                <span><b className="num-tabular" style={{ color: 'var(--tiranga-saffron)' }}>108</b> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Medical</span></span>
                <span><b className="num-tabular" style={{ color: 'var(--tiranga-saffron)' }}>101</b> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Fire</span></span>
                <span><b className="num-tabular" style={{ color: 'var(--tiranga-saffron)' }}>1078</b> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>NDMA</span></span>
              </div>
            </div>
          </section>

          {/* Right Auth Column (Full Desktop Card + Mobile Standalone) */}
          <div className="login-auth-column">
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
                    fontWeight: 600,
                    whiteSpace: 'normal',
                    textAlign: 'left',
                    lineHeight: 1.35
                  }}
                >
                  <span>Skip Login — Emergency Report &amp; Vital India Info</span>
                  <ArrowRight size={14} color="var(--tiranga-green)" style={{ flexShrink: 0 }} />
                </button>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
                  No account required to report an urgent emergency or check India alerts &amp; helplines.
                </div>
              </div>
            </div>
          </div>

          {/* Emergency Direct Helplines Footer (Mobile / Tablet Only) */}
          <div
            className="card login-mobile-helplines"
            style={{
              padding: '10px 14px',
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
        </div>
      </main>
    </div>
  );
};
