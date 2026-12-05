import { useEffect, useState } from 'react';
import { verifyPhoneNumber, PhoneVerificationResult } from '../services/api';

export interface PhoneVerificationState {
  checking: boolean;
  result: PhoneVerificationResult | null;
}

export function usePhoneVerification(phone: string, enabled: boolean): PhoneVerificationState {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<PhoneVerificationResult | null>(null);

  useEffect(() => {
    const trimmed = phone.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (!enabled || digits.length < 7) {
      setChecking(false);
      setResult(null);
      return;
    }

    let cancelled = false;
    setChecking(true);

    const timer = window.setTimeout(() => {
      verifyPhoneNumber(trimmed, 'IN')
        .then((res) => {
          if (!cancelled) setResult(res);
        })
        .catch(() => {
          if (!cancelled) setResult(null);
        })
        .finally(() => {
          if (!cancelled) setChecking(false);
        });
    }, 380);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phone, enabled]);

  return { checking, result };
}
