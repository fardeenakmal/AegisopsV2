import React, { useEffect, useState } from 'react';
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
  PhoneCall,
  Eye,
  EyeOff
} from 'lucide-react';
import {
  fetchOtpConfig,
  loginUser,
  loginWithEmailOtp,
  OtpDispatchResult,
  registerCitizen,
  sendEmailOtp
} from '../services/api';
import { GoogleSignInButton } from './GoogleSignInButton';
import { EmailStatusHint } from './EmailStatusHint';
import { PhoneStatusHint } from './PhoneStatusHint';
import { EmailOtpVerificationBox } from './EmailOtpVerificationBox';
import {
  validateSignIn,
  validateRegister,
  getPasswordStrength,
  SignInErrors,
  RegisterErrors
} from '../utils/authValidation';
import { useEmailVerification } from '../utils/useEmailVerification';
import { usePhoneVerification } from '../utils/usePhoneVerification';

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
  const [signInMethod, setSignInMethod] = useState<'PASSWORD' | 'OTP'>('PASSWORD');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showSignInPass, setShowSignInPass] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signInFieldErrors, setSignInFieldErrors] = useState<SignInErrors>({});
  const [signInOtpDispatch, setSignInOtpDispatch] = useState<OtpDispatchResult | null>(null);
  const [signInOtpCode, setSignInOtpCode] = useState('');

  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regZoneId, setRegZoneId] = useState('zone-mh-mum');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regFieldErrors, setRegFieldErrors] = useState<RegisterErrors>({});
  const [regOtpDispatch, setRegOtpDispatch] = useState<OtpDispatchResult | null>(null);
  const [regOtpCode, setRegOtpCode] = useState('');
  const [otpEnabled, setOtpEnabled] = useState(false);

  useEffect(() => {
    fetchOtpConfig()
      .then((cfg) => setOtpEnabled(Boolean(cfg?.enabled)))
      .catch(() => {});
  }, []);

  const strength = getPasswordStrength(regPassword);
  const emailVerification = useEmailVerification(regEmail, activeTab === 'register' && !regOtpDispatch);
  const phoneVerification = usePhoneVerification(regPhone, activeTab === 'register' && !regOtpDispatch);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginRoleMode === 'CITIZEN' && signInMethod === 'OTP') {
      const cleanEmail = identifier.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        setSignInFieldErrors({ identifier: 'Enter a valid registered email address.' });
        return;
      }
      setIsSigningIn(true);
      setSignInError(null);
      try {
        if (!signInOtpDispatch) {
          const dispatch = await sendEmailOtp(cleanEmail, undefined, 'LOGIN');
          setSignInOtpDispatch(dispatch);
        } else {
          if (!/^[0-9]{6}$/.test(signInOtpCode.trim())) {
            setSignInError('Enter the 6-digit OTP code sent to your email.');
            return;
          }
          const data = await loginWithEmailOtp(cleanEmail, signInOtpCode.trim());
          onLoginSuccess(data.user, data.token);
        }
      } catch (err: any) {
        setSignInError(err.message || 'Email OTP verification failed.');
      } finally {
        setIsSigningIn(false);
      }
      return;
    }

    const fieldErrs = validateSignIn(identifier, password);
    setSignInFieldErrors(fieldErrs);
    if (Object.keys(fieldErrs).length > 0) return;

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
    if (!regOtpDispatch) {
      const fieldErrs = validateRegister({
        fullName: regFullName,
        email: regEmail,
        phone: regPhone,
        password: regPassword
      });
      if (!fieldErrs.email && emailVerification.result && !emailVerification.result.valid) {
        fieldErrs.email = emailVerification.result.message;
      }
      if (!fieldErrs.phone && phoneVerification.result && !phoneVerification.result.valid) {
        fieldErrs.phone = phoneVerification.result.message;
      }
      setRegFieldErrors(fieldErrs);
      if (Object.keys(fieldErrs).length > 0) return;

      if (otpEnabled) {
        setIsRegistering(true);
        setRegError(null);
        try {
          const dispatch = await sendEmailOtp(regEmail.trim().toLowerCase(), regFullName.trim(), 'REGISTER');
          setRegOtpDispatch(dispatch);
          setRegOtpCode('');
        } catch (err: any) {
          setRegError(err.message || 'Unable to send verification OTP.');
        } finally {
          setIsRegistering(false);
        }
        return;
      }

      setIsRegistering(true);
      setRegError(null);
      try {
        const data = await registerCitizen({
          fullName: regFullName.trim(),
          email: regEmail.trim().toLowerCase(),
          phoneNumber: regPhone.trim() || undefined,
          zoneId: regZoneId,
          password: regPassword,
          role: 'PUBLIC'
        });
        onLoginSuccess(data.user, data.token);
      } catch (err: any) {
        setRegError(err.message || 'Registration failed.');
      } finally {
        setIsRegistering(false);
      }
      return;
    }

    if (!/^[0-9]{6}$/.test(regOtpCode.trim())) {
      setRegError('Enter the 6-digit verification code sent to your email.');
      return;
    }

    setIsRegistering(true);
    setRegError(null);
    try {
      const data = await registerCitizen({
        fullName: regFullName.trim(),
        email: regEmail.trim().toLowerCase(),
        phoneNumber: regPhone.trim() || undefined,
        zoneId: regZoneId,
        password: regPassword,
        role: 'PUBLIC',
        otpCode: regOtpCode.trim()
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

      {/* Top Navigation Header */}
      <header
        style={{
          padding: '11px 28px',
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
            style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover', border: '1px solid var(--border-default)' }}
          />
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 7 }}>
              <span>AegisOps Bharat</span>
              <span
                style={{
                  fontSize: 10,
                  padding: '1px 6px',
                  borderRadius: 4,
                  background: 'var(--bg-muted)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-default)',
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)'
                }}
              >
                INDIA
              </span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Disaster Response &amp; Citizen Coordination Portal
            </div>
          </div>
        </div>

        <button onClick={onToggleTheme} className="btn-icon" aria-label="Toggle theme" title="Switch theme">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </header>

      {/* Main Layout */}
      <main className="login-main-area">
        <div className="login-split-container">
          {/* Desktop Only: Clean Institutional Branding Panel (Non-AI Civic Style) */}
          <section className="login-project-panel view-transition-enter" aria-label="AegisOps Bharat overview">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
              {/* Institutional Classification Strip */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: 12,
                  borderBottom: '1px solid var(--border-subtle)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-muted)'
                }}
              >
                <span style={{ color: 'var(--tiranga-saffron-dark)', fontWeight: 600, letterSpacing: '0.08em' }}>
                  REPUBLIC OF INDIA • EMERGENCY GRID
                </span>
                <span>NDMA / SDMA / 112</span>
              </div>

              {/* Clean Crest Seal + Solid Display Title */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                <div
                  style={{
                    position: 'relative',
                    width: 136,
                    height: 136,
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <svg viewBox="0 0 180 180" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
                    <defs>
                      <path id="aegisTopArc" d="M 22,92 A 68,68 0 1,1 158,92" />
                      <path id="aegisBottomArc" d="M 19,94 A 71,71 0 0,0 161,94" />
                    </defs>
                    <circle cx="90" cy="90" r="82" fill="none" stroke="var(--border-default)" strokeWidth="1" />
                    <circle cx="90" cy="90" r="54" fill="none" stroke="var(--border-subtle)" strokeWidth="1" />
                    <text fill="var(--tiranga-saffron-dark)" fontSize="9.8" fontWeight="700" letterSpacing="2.2" fontFamily="Inter, sans-serif">
                      <textPath href="#aegisTopArc" startOffset="50%" textAnchor="middle">
                        BHARAT COMMAND
                      </textPath>
                    </text>
                    <text fill="var(--tiranga-green)" fontSize="9.4" fontWeight="600" letterSpacing="2" fontFamily="Inter, sans-serif">
                      <textPath href="#aegisBottomArc" startOffset="50%" textAnchor="middle">
                        RAPID RESPONSE
                      </textPath>
                    </text>
                  </svg>
                  <img
                    src="/aegisops-logo.jpg"
                    alt="AegisOps Bharat Emblem"
                    style={{
                      width: 78,
                      height: 78,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '1px solid var(--border-medium)',
                      position: 'relative',
                      zIndex: 1
                    }}
                  />
                </div>

                <div style={{ minWidth: 0 }}>
                  <h1
                    style={{
                      fontSize: 38,
                      fontWeight: 700,
                      lineHeight: 1.06,
                      letterSpacing: '-0.03em',
                      margin: 0,
                      color: 'var(--text-primary)'
                    }}
                  >
                    AegisOps Bharat
                  </h1>
                  <div
                    style={{
                      width: 84,
                      height: 3,
                      borderRadius: 1,
                      marginTop: 12,
                      background: 'linear-gradient(90deg, #ff9933 0%, #ff9933 33%, #1e3a8a 33%, #1e3a8a 66%, #138808 66%, #138808 100%)'
                    }}
                  />
                  <p style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--text-secondary)', margin: '12px 0 0', maxWidth: 420 }}>
                    Citizen incident reporting, real-time hazard bulletins &amp; verified dispatch coordination across India.
                  </p>
                </div>
              </div>

              {/* Structured Hairline Operational Table (No Floating Glow Cards) */}
              <div
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 6,
                  background: 'var(--bg-subtle)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))'
                }}
              >
                <div style={{ padding: '14px 16px', borderRight: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                    <MapPin size={14} color="var(--tiranga-saffron-dark)" />
                    <span>Citizen Intake</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    GPS, photos &amp; video links
                  </div>
                </div>

                <div style={{ padding: '14px 16px', borderRight: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                    <Radio size={14} color="var(--accent-blue)" />
                    <span>Live Feeds</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    NDMA SACHET, AQI &amp; weather
                  </div>
                </div>

                <div style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                    <Camera size={14} color="var(--tiranga-green)" />
                    <span>Verified Triage</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    Admin review &amp; tracking
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Bottom Helplines Strip */}
            <div
              style={{
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                <PhoneCall size={13} color="var(--tiranga-green)" />
                <span>24x7 National Helplines</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', fontSize: 12.5 }}>
                <span><b className="num-tabular" style={{ color: 'var(--text-primary)' }}>112</b> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Emergency</span></span>
                <span><b className="num-tabular" style={{ color: 'var(--text-primary)' }}>108</b> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Medical</span></span>
                <span><b className="num-tabular" style={{ color: 'var(--text-primary)' }}>101</b> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Fire</span></span>
                <span><b className="num-tabular" style={{ color: 'var(--text-primary)' }}>1078</b> <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>NDMA</span></span>
              </div>
            </div>
          </section>

          {/* Right Auth Column */}
          <div className="login-auth-column view-transition-enter">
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
                  padding: '16px 22px 14px',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  background: 'var(--bg-subtle)'
                }}
              >
                <img
                  src="/aegisops-logo.jpg"
                  alt="AegisOps Emblem"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 8,
                    objectFit: 'cover',
                    border: '1px solid var(--border-default)',
                    flexShrink: 0
                  }}
                />
                <div>
                  <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                    Portal Authentication
                  </h2>
                  <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0', lineHeight: 1.4 }}>
                    Sign in, register, or skip login for urgent reporting.
                  </p>
                </div>
              </div>

              <div style={{ padding: '14px 22px 0' }}>
                <div className="segmented-control" style={{ width: '100%' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('signin');
                      setRegError(null);
                    }}
                    className={`segmented-btn ${activeTab === 'signin' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('register');
                      setSignInError(null);
                    }}
                    className={`segmented-btn ${activeTab === 'register' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                  >
                    Register Citizen
                  </button>
                </div>
              </div>

              <div style={{ padding: '16px 22px 22px' }}>
                {activeTab === 'signin' ? (
                  <form onSubmit={handleSignIn} noValidate className="tab-panel-fade" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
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
                            setSignInMethod('PASSWORD');
                            setSignInOtpDispatch(null);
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

                    {loginRoleMode === 'CITIZEN' && otpEnabled && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                        <span style={{ color: 'var(--text-muted)' }}>Authentication Method</span>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => {
                              setSignInMethod('PASSWORD');
                              setSignInOtpDispatch(null);
                              setSignInError(null);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              cursor: 'pointer',
                              fontSize: 11,
                              fontWeight: signInMethod === 'PASSWORD' ? 700 : 500,
                              color: signInMethod === 'PASSWORD' ? 'var(--text-primary)' : 'var(--text-muted)',
                              textDecoration: signInMethod === 'PASSWORD' ? 'underline' : 'none'
                            }}
                          >
                            Password
                          </button>
                          <span style={{ color: 'var(--border-default)' }}>|</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSignInMethod('OTP');
                              setSignInOtpDispatch(null);
                              setSignInOtpCode('');
                              setSignInError(null);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              cursor: 'pointer',
                              fontSize: 11,
                              fontWeight: signInMethod === 'OTP' ? 700 : 500,
                              color: signInMethod === 'OTP' ? 'var(--tiranga-green-light)' : 'var(--text-muted)',
                              textDecoration: signInMethod === 'OTP' ? 'underline' : 'none'
                            }}
                          >
                            Email OTP
                          </button>
                        </div>
                      </div>
                    )}

                    {signInError && (
                      <div className="form-alert-error">
                        <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                        <span>{signInError}</span>
                      </div>
                    )}

                    <div>
                      <label className="form-label">
                        {loginRoleMode === 'ADMIN'
                          ? 'Admin Username or Email'
                          : signInMethod === 'OTP'
                          ? 'Registered Citizen Email'
                          : 'Citizen Username or Email'}
                      </label>
                      <div style={{ position: 'relative' }}>
                        <User size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                        <input
                          type={signInMethod === 'OTP' ? 'email' : 'text'}
                          placeholder={
                            loginRoleMode === 'ADMIN'
                              ? 'admin or admin@ndma.gov.in'
                              : signInMethod === 'OTP'
                              ? 'name@example.in'
                              : 'citizen or email'
                          }
                          value={identifier}
                          disabled={Boolean(signInOtpDispatch)}
                          onChange={(e) => {
                            setIdentifier(e.target.value);
                            if (signInFieldErrors.identifier) setSignInFieldErrors((p) => ({ ...p, identifier: undefined }));
                          }}
                          className={`form-input ${signInFieldErrors.identifier ? 'input-invalid' : ''}`}
                          style={{ paddingLeft: 30 }}
                        />
                      </div>
                      {signInFieldErrors.identifier && <div className="field-error-text">{signInFieldErrors.identifier}</div>}
                    </div>

                    {signInMethod === 'PASSWORD' || loginRoleMode === 'ADMIN' ? (
                      <div>
                        <label className="form-label">Password</label>
                        <div style={{ position: 'relative' }}>
                          <Key size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                          <input
                            type={showSignInPass ? 'text' : 'password'}
                            placeholder="Enter password"
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              if (signInFieldErrors.password) setSignInFieldErrors((p) => ({ ...p, password: undefined }));
                            }}
                            className={`form-input ${signInFieldErrors.password ? 'input-invalid' : ''}`}
                            style={{ paddingLeft: 30, paddingRight: 34 }}
                          />
                          <button
                            type="button"
                            onClick={() => setShowSignInPass((v) => !v)}
                            className="input-trailing-btn"
                            aria-label={showSignInPass ? 'Hide password' : 'Show password'}
                          >
                            {showSignInPass ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        </div>
                        {signInFieldErrors.password && <div className="field-error-text">{signInFieldErrors.password}</div>}
                      </div>
                    ) : signInOtpDispatch ? (
                      <EmailOtpVerificationBox
                        dispatchResult={signInOtpDispatch}
                        otpCode={signInOtpCode}
                        onOtpChange={setSignInOtpCode}
                        onResend={async () => {
                          const refreshed = await sendEmailOtp(identifier.trim().toLowerCase(), undefined, 'LOGIN');
                          setSignInOtpDispatch(refreshed);
                        }}
                        onBack={() => {
                          setSignInOtpDispatch(null);
                          setSignInOtpCode('');
                          setSignInError(null);
                        }}
                      />
                    ) : null}

                    <button
                      type="submit"
                      disabled={isSigningIn}
                      className="btn btn-primary"
                      style={{
                        padding: '10px 16px',
                        marginTop: 2,
                        background: loginRoleMode === 'ADMIN' ? 'var(--tiranga-saffron-dark)' : '#1e3a8a',
                        borderColor: loginRoleMode === 'ADMIN' ? 'var(--tiranga-saffron-dark)' : '#1e3a8a'
                      }}
                    >
                      {isSigningIn ? (
                        <>
                          <Loader2 size={14} className="spin-anim" />
                          <span>{signInMethod === 'OTP' && !signInOtpDispatch ? 'Sending OTP...' : 'Signing In...'}</span>
                        </>
                      ) : (
                        <>
                          <LogIn size={14} />
                          <span>
                            {loginRoleMode === 'ADMIN'
                              ? 'Sign In as Administrator'
                              : signInMethod === 'OTP'
                              ? signInOtpDispatch
                                ? 'Verify Email & Sign In'
                                : 'Send Email Login OTP'
                              : 'Sign In as Citizen'}
                          </span>
                        </>
                      )}
                    </button>

                    {loginRoleMode === 'CITIZEN' && (
                      <>
                        <div className="auth-divider"><span>or</span></div>
                        <GoogleSignInButton
                          theme={theme}
                          onSuccess={(user, token) => onLoginSuccess(user, token)}
                          onError={(msg) => setSignInError(msg)}
                        />
                      </>
                    )}
                  </form>
                ) : (
                  <form onSubmit={handleRegister} noValidate className="tab-panel-fade" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {regError && (
                      <div className="form-alert-error">
                        <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                        <span>{regError}</span>
                      </div>
                    )}

                    {regOtpDispatch ? (
                      <EmailOtpVerificationBox
                        dispatchResult={regOtpDispatch}
                        otpCode={regOtpCode}
                        onOtpChange={setRegOtpCode}
                        onResend={async () => {
                          const refreshed = await sendEmailOtp(
                            regEmail.trim().toLowerCase(),
                            regFullName.trim(),
                            'REGISTER'
                          );
                          setRegOtpDispatch(refreshed);
                        }}
                        onBack={() => {
                          setRegOtpDispatch(null);
                          setRegOtpCode('');
                          setRegError(null);
                        }}
                      />
                    ) : (
                      <>
                        <div>
                          <label className="form-label">Full Name *</label>
                          <input
                            type="text"
                            placeholder="Your full name"
                            value={regFullName}
                            onChange={(e) => {
                              setRegFullName(e.target.value);
                              if (regFieldErrors.fullName) setRegFieldErrors((p) => ({ ...p, fullName: undefined }));
                            }}
                            className={`form-input ${regFieldErrors.fullName ? 'input-invalid' : ''}`}
                          />
                          {regFieldErrors.fullName && <div className="field-error-text">{regFieldErrors.fullName}</div>}
                        </div>

                        <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
                          <div>
                            <label className="form-label">Email *</label>
                            <div style={{ position: 'relative' }}>
                              <Mail size={12} color="var(--text-muted)" style={{ position: 'absolute', left: 9, top: 10 }} />
                              <input
                                type="email"
                                placeholder="name@example.in"
                                value={regEmail}
                                onChange={(e) => {
                                  setRegEmail(e.target.value);
                                  if (regFieldErrors.email) setRegFieldErrors((p) => ({ ...p, email: undefined }));
                                }}
                                className={`form-input ${regFieldErrors.email || (emailVerification.result && !emailVerification.result.valid) ? 'input-invalid' : ''}`}
                                style={{ paddingLeft: 28 }}
                              />
                            </div>
                            <EmailStatusHint
                              error={regFieldErrors.email}
                              checking={emailVerification.checking}
                              result={emailVerification.result}
                              onApplySuggestion={(suggested) => setRegEmail(suggested)}
                            />
                          </div>
                          <div>
                            <label className="form-label">Phone</label>
                            <div style={{ position: 'relative' }}>
                              <Phone size={12} color="var(--text-muted)" style={{ position: 'absolute', left: 9, top: 10 }} />
                              <input
                                type="tel"
                                placeholder="+91 98XXXXXXXX"
                                value={regPhone}
                                onChange={(e) => {
                                  setRegPhone(e.target.value);
                                  if (regFieldErrors.phone) setRegFieldErrors((p) => ({ ...p, phone: undefined }));
                                }}
                                className={`form-input num-tabular ${regFieldErrors.phone || (phoneVerification.result && !phoneVerification.result.valid) ? 'input-invalid' : ''}`}
                                style={{ paddingLeft: 28 }}
                              />
                            </div>
                            <PhoneStatusHint
                              error={regFieldErrors.phone}
                              checking={phoneVerification.checking}
                              result={phoneVerification.result}
                            />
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
                          <label className="form-label">Password *</label>
                          <div style={{ position: 'relative' }}>
                            <Key size={12} color="var(--text-muted)" style={{ position: 'absolute', left: 9, top: 10 }} />
                            <input
                              type={showRegPass ? 'text' : 'password'}
                              placeholder="Min 8 chars, letters & numbers"
                              value={regPassword}
                              onChange={(e) => {
                                setRegPassword(e.target.value);
                                if (regFieldErrors.password) setRegFieldErrors((p) => ({ ...p, password: undefined }));
                              }}
                              className={`form-input ${regFieldErrors.password ? 'input-invalid' : ''}`}
                              style={{ paddingLeft: 28, paddingRight: 34 }}
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegPass((v) => !v)}
                              className="input-trailing-btn"
                              aria-label={showRegPass ? 'Hide password' : 'Show password'}
                            >
                              {showRegPass ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </div>
                          {regFieldErrors.password && <div className="field-error-text">{regFieldErrors.password}</div>}
                          {regPassword && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5 }}>
                              <div style={{ flex: 1, height: 3, borderRadius: 2, background: 'var(--border-subtle)', overflow: 'hidden' }}>
                                <div style={{ width: `${(strength.score / 4) * 100}%`, height: '100%', background: strength.color, transition: 'width 0.2s ease' }} />
                              </div>
                              <span style={{ fontSize: 10.5, fontWeight: 600, color: strength.color }}>{strength.label}</span>
                            </div>
                          )}
                        </div>
                      </>
                    )}

                    <button
                      type="submit"
                      disabled={isRegistering}
                      className="btn btn-primary"
                      style={{ padding: '10px 16px', marginTop: 2, background: 'var(--tiranga-green)', borderColor: 'var(--tiranga-green)' }}
                    >
                      {isRegistering ? (
                        <>
                          <Loader2 size={14} className="spin-anim" />
                          <span>{regOtpDispatch ? 'Verifying & Creating...' : otpEnabled ? 'Sending Email OTP...' : 'Creating Account...'}</span>
                        </>
                      ) : (
                        <>
                          <UserPlus size={14} />
                          <span>{regOtpDispatch ? 'Verify Email & Sign In' : otpEnabled ? 'Send Email OTP & Continue' : 'Create Citizen Account'}</span>
                        </>
                      )}
                    </button>

                    <div className="auth-divider"><span>or</span></div>
                    <GoogleSignInButton
                      zoneId={regZoneId}
                      theme={theme}
                      onSuccess={(user, token) => onLoginSuccess(user, token)}
                      onError={(msg) => setRegError(msg)}
                    />
                  </form>
                )}

                {/* Skip Login Section */}
                <div
                  style={{
                    marginTop: 14,
                    paddingTop: 12,
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  <button
                    type="button"
                    onClick={onSkipLogin}
                    className="btn btn-secondary"
                    style={{
                      width: '100%',
                      padding: '9px 14px',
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
                    No account required for emergency intake, India alerts, or helplines.
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile / Tablet Helplines Footer */}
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
