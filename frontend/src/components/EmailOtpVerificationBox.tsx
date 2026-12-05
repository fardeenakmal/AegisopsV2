import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, MailCheck, RefreshCw } from 'lucide-react';
import { OtpDispatchResult } from '../services/api';

interface EmailOtpVerificationBoxProps {
  dispatchResult: OtpDispatchResult;
  otpCode: string;
  onOtpChange: (value: string) => void;
  onResend: () => Promise<void>;
  onBack?: () => void;
  error?: string | null;
}

/** Shared 6-digit Email OTP verification input block for live inbox delivery. */
export const EmailOtpVerificationBox: React.FC<EmailOtpVerificationBoxProps> = ({
  dispatchResult,
  otpCode,
  onOtpChange,
  onResend,
  onBack,
  error
}) => {
  const [cooldown, setCooldown] = useState(20);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    setCooldown(20);
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [dispatchResult.email]);

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      await onResend();
      setCooldown(20);
    } finally {
      setResending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        className="card"
        style={{
          padding: '10px 12px',
          background: 'var(--bg-subtle)',
          borderLeft: '3px solid var(--tiranga-green)',
          display: 'flex',
          flexDirection: 'column',
          gap: 5
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
            <MailCheck size={14} color="var(--tiranga-green)" />
            Check Your Email Inbox
          </span>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: 11,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              <ArrowLeft size={11} />
              Edit details
            </button>
          )}
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
          {dispatchResult.notice}
        </div>
      </div>

      <div>
        <label className="form-label">6-Digit Email Verification Code *</label>
        <div style={{ position: 'relative' }}>
          <KeyRound size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: 10 }} />
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="Enter 6-digit OTP"
            value={otpCode}
            onChange={(e) => onOtpChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className={`form-input font-mono ${error ? 'input-invalid' : ''}`}
            style={{ paddingLeft: 30, letterSpacing: '0.24em', fontWeight: 700, fontSize: 14 }}
          />
        </div>
        {error && <div className="field-error-text">{error}</div>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
        <span>Code valid for 10 minutes</span>
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: cooldown > 0 ? 'var(--text-muted)' : 'var(--accent-blue)',
            fontWeight: 600,
            fontSize: 11,
            cursor: cooldown > 0 ? 'default' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4
          }}
        >
          <RefreshCw size={11} className={resending ? 'spin-anim' : ''} />
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
        </button>
      </div>
    </div>
  );
};
