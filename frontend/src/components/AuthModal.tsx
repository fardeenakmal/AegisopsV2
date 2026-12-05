import React, { useEffect, useState } from 'react';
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
  AlertTriangle,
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
  const isGuest = !currentUser || currentUser.username === 'guest_citizen' || !localStorage.getItem('aegisops_token');
  const [activeTab, setActiveTab] = useState<'signin' | 'register'>('signin');
  const [loginRoleMode, setLoginRoleMode] = useState<'CITIZEN' | 'ADMIN'>('CITIZEN');
  const [signInMethod, setSignInMethod] = useState<'PASSWORD' | 'OTP'>('PASSWORD');
  const [otpEnabled, setOtpEnabled] = useState(false);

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

  useEffect(() => {
    fetchOtpConfig()
      .then((cfg) => setOtpEnabled(Boolean(cfg?.enabled)))
      .catch(() => {});
  }, []);

  const strength = getPasswordStrength(regPassword);
  const emailVerification = useEmailVerification(regEmail, isGuest && activeTab === 'register' && !regOtpDispatch);
  const phoneVerification = usePhoneVerification(regPhone, isGuest && activeTab === 'register' && !regOtpDispatch);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginRoleMode === 'CITIZEN' && signInMethod === 'OTP' && otpEnabled) {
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
          onClose();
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
      onClose();
    } catch (err: any) {
      setSignInError(err.message || 'Login failed. Please verify credentials.');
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
        onClose();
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

  const currentTheme = (document.documentElement.getAttribute('data-theme') as 'dark' | 'light') || 'light';

  // Logged-in users must ONLY see Log Out (never Sign In / Register)
  if (!isGuest && currentUser) {
    return (
      <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="modal-card" style={{ maxWidth: 380 }}>
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Lock size={16} color="var(--text-secondary)" />
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Active Session
              </h3>
            </div>
            <button onClick={onClose} className="btn-icon" aria-label="Close modal">
              <X size={16} />
            </button>
          </div>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Signed in as <strong style={{ color: 'var(--text-primary)' }}>{currentUser.fullName}</strong>{' '}
              <span className="badge badge-info" style={{ fontSize: 10 }}>{currentUser.role}</span>
            </div>
            <button
              onClick={handleSignOut}
              className="btn btn-danger"
              style={{ width: '100%', padding: '10px 14px', justifyContent: 'center' }}
            >
              <LogOut size={14} />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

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
                Authenticate as Citizen or Administrator
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '12px 18px 0' }}>
          <div className="segmented-control" style={{ width: '100%' }}>
            <button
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
              onClick={() => {
                setActiveTab('register');
                setSignInError(null);
              }}
              className={`segmented-btn ${activeTab === 'register' ? 'active' : ''}`}
              style={{ flex: 1 }}
            >
              Register
            </button>
          </div>
        </div>

        <div className="modal-body">
          {activeTab === 'signin' ? (
            <form onSubmit={handleSignIn} noValidate className="tab-panel-fade" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                      setSignInMethod('PASSWORD');
                      setSignInOtpDispatch(null);
                      setSignInError(null);
                    }}
                    className={`segmented-btn ${loginRoleMode === 'ADMIN' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                  >
                    Admin Login
                  </button>
                </div>
              </div>

              {loginRoleMode === 'CITIZEN' && otpEnabled && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Method</span>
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
                        color: signInMethod === 'OTP' ? 'var(--tiranga-green)' : 'var(--text-muted)',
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
                  <AlertTriangle size={13} style={{ flexShrink: 0 }} />
                  <span>{signInError}</span>
                </div>
              )}

              <div>
                <label className="form-label">
                  {loginRoleMode === 'ADMIN'
                    ? 'Admin Email or Username'
                    : signInMethod === 'OTP'
                    ? 'Registered Email'
                    : 'Email or Username'}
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
                        : 'username or email'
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

              <button type="submit" disabled={isSigningIn} className="btn btn-primary" style={{ padding: '10px 16px', marginTop: 2 }}>
                {isSigningIn ? (
                  <>
                    <Loader2 size={14} className="spin-anim" />
                    <span>{signInMethod === 'OTP' && !signInOtpDispatch ? 'Sending OTP...' : 'Signing In...'}</span>
                  </>
                ) : (
                  <>
                    <LogIn size={14} />
                    <span>
                      {signInMethod === 'OTP' && loginRoleMode === 'CITIZEN'
                        ? signInOtpDispatch
                          ? 'Verify Email & Sign In'
                          : 'Send Email Login OTP'
                        : 'Sign In'}
                    </span>
                  </>
                )}
              </button>

              {loginRoleMode === 'CITIZEN' && (
                <>
                  <div className="auth-divider"><span>or</span></div>
                  <GoogleSignInButton
                    theme={currentTheme}
                    onSuccess={(user, token) => {
                      onLoginSuccess(user, token);
                      onClose();
                    }}
                    onError={(msg) => setSignInError(msg)}
                  />
                </>
              )}
            </form>
          ) : (
            <form onSubmit={handleRegister} noValidate className="tab-panel-fade" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {regError && (
                <div className="form-alert-error">
                  <AlertTriangle size={13} style={{ flexShrink: 0 }} />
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
                    <div style={{ position: 'relative' }}>
                      <User size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                      <input
                        type="text"
                        placeholder="Full name"
                        value={regFullName}
                        onChange={(e) => {
                          setRegFullName(e.target.value);
                          if (regFieldErrors.fullName) setRegFieldErrors((p) => ({ ...p, fullName: undefined }));
                        }}
                        className={`form-input ${regFieldErrors.fullName ? 'input-invalid' : ''}`}
                        style={{ paddingLeft: 30 }}
                      />
                    </div>
                    {regFieldErrors.fullName && <div className="field-error-text">{regFieldErrors.fullName}</div>}
                  </div>

                  <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
                    <div>
                      <label className="form-label">Phone</label>
                      <div style={{ position: 'relative' }}>
                        <Phone size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                        <input
                          type="tel"
                          placeholder="+91 9876543210"
                          value={regPhone}
                          onChange={(e) => {
                            setRegPhone(e.target.value);
                            if (regFieldErrors.phone) setRegFieldErrors((p) => ({ ...p, phone: undefined }));
                          }}
                          className={`form-input num-tabular ${regFieldErrors.phone || (phoneVerification.result && !phoneVerification.result.valid) ? 'input-invalid' : ''}`}
                          style={{ paddingLeft: 30 }}
                        />
                      </div>
                      <PhoneStatusHint
                        error={regFieldErrors.phone}
                        checking={phoneVerification.checking}
                        result={phoneVerification.result}
                      />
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
                    <label className="form-label">Email *</label>
                    <div style={{ position: 'relative' }}>
                      <Mail size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                      <input
                        type="email"
                        placeholder="name@example.in"
                        value={regEmail}
                        onChange={(e) => {
                          setRegEmail(e.target.value);
                          if (regFieldErrors.email) setRegFieldErrors((p) => ({ ...p, email: undefined }));
                        }}
                        className={`form-input ${regFieldErrors.email || (emailVerification.result && !emailVerification.result.valid) ? 'input-invalid' : ''}`}
                        style={{ paddingLeft: 30 }}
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
                    <label className="form-label">Password *</label>
                    <div style={{ position: 'relative' }}>
                      <Key size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
                      <input
                        type={showRegPass ? 'text' : 'password'}
                        placeholder="Min 8 chars, letters & numbers"
                        value={regPassword}
                        onChange={(e) => {
                          setRegPassword(e.target.value);
                          if (regFieldErrors.password) setRegFieldErrors((p) => ({ ...p, password: undefined }));
                        }}
                        className={`form-input ${regFieldErrors.password ? 'input-invalid' : ''}`}
                        style={{ paddingLeft: 30, paddingRight: 34 }}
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

              <button type="submit" disabled={isRegistering} className="btn btn-primary" style={{ padding: '10px 16px', marginTop: 2 }}>
                {isRegistering ? (
                  <>
                    <Loader2 size={14} className="spin-anim" />
                    <span>{regOtpDispatch ? 'Verifying...' : otpEnabled ? 'Sending OTP...' : 'Creating Account...'}</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={14} />
                    <span>{regOtpDispatch ? 'Verify Email & Create Account' : otpEnabled ? 'Send Email OTP & Continue' : 'Create Account'}</span>
                  </>
                )}
              </button>

              <div className="auth-divider"><span>or</span></div>
              <GoogleSignInButton
                zoneId={regZoneId}
                theme={currentTheme}
                onSuccess={(user, token) => {
                  onLoginSuccess(user, token);
                  onClose();
                }}
                onError={(msg) => setRegError(msg)}
              />
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
