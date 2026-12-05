import { useEffect, useState } from 'react';
import { verifyEmailAddress, EmailVerificationResult } from '../services/api';

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface EmailVerificationState {
  checking: boolean;
  result: EmailVerificationResult | null;
}

export function useEmailVerification(email: string, enabled: boolean): EmailVerificationState {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<EmailVerificationResult | null>(null);

  useEffect(() => {
    const trimmed = email.trim().toLowerCase();
    if (!enabled || !BASIC_EMAIL_RE.test(trimmed)) {
      setChecking(false);
      setResult(null);
      return;
    }

    let cancelled = false;
    setChecking(true);

    const timer = window.setTimeout(() => {
      verifyEmailAddress(trimmed)
        .then((res) => {
          if (!cancelled) {
            setResult(res);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResult(null);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setChecking(false);
          }
        });
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [email, enabled]);

  return { checking, result };
}
