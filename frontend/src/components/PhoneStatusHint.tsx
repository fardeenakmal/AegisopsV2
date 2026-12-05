import React from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { PhoneVerificationResult } from '../services/api';

interface PhoneStatusHintProps {
  error?: string;
  checking: boolean;
  result: PhoneVerificationResult | null;
}

/** Displays client validation errors or live libphonenumber validation state. */
export const PhoneStatusHint: React.FC<PhoneStatusHintProps> = ({ error, checking, result }) => {
  if (error) {
    return <div className="field-error-text">{error}</div>;
  }

  if (checking) {
    return (
      <div className="field-checking-text">
        <Loader2 size={11} className="spin-anim" />
        <span>Validating number...</span>
      </div>
    );
  }

  if (result && !result.valid) {
    return <div className="field-error-text">{result.message}</div>;
  }

  if (result?.valid) {
    return (
      <div className="field-verified-text">
        <CheckCircle2 size={11} />
        <span>
          Valid {result.regionCode} ({result.normalizedE164})
        </span>
      </div>
    );
  }

  return null;
};
