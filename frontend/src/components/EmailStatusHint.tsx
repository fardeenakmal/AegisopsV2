import React from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { EmailVerificationResult } from '../services/api';

interface EmailStatusHintProps {
  error?: string;
  checking: boolean;
  result: EmailVerificationResult | null;
  onApplySuggestion: (suggestedEmail: string) => void;
}

/** Displays client validation errors or live free-API email domain verification state. */
export const EmailStatusHint: React.FC<EmailStatusHintProps> = ({
  error,
  checking,
  result,
  onApplySuggestion
}) => {
  if (error) {
    return <div className="field-error-text">{error}</div>;
  }

  if (checking) {
    return (
      <div className="field-checking-text">
        <Loader2 size={11} className="spin-anim" />
        <span>Verifying domain...</span>
      </div>
    );
  }

  if (result && !result.valid) {
    return (
      <div className="field-error-text">
        {result.message}
        {result.didYouMean && (
          <button
            type="button"
            className="field-typo-btn"
            onClick={() => onApplySuggestion(result.didYouMean!)}
          >
            Use {result.didYouMean}
          </button>
        )}
      </div>
    );
  }

  if (result?.valid) {
    return (
      <div className="field-verified-text">
        <CheckCircle2 size={11} />
        <span>Verified domain ({result.provider})</span>
      </div>
    );
  }

  return null;
};
