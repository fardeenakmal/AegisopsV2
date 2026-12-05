import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchGoogleAuthConfig, loginWithGoogle } from '../services/api';

declare global {
  interface Window {
    google?: any;
  }
}

interface GoogleSignInButtonProps {
  zoneId?: string;
  theme?: 'dark' | 'light';
  onSuccess: (user: any, token: string) => void;
  onError: (message: string) => void;
}

let gsiScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-aegisops-gsi="true"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.setAttribute('data-aegisops-gsi', 'true');
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Unable to reach Google Sign-In service'));
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  zoneId,
  theme = 'dark',
  onSuccess,
  onError
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string>(() => (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID?.trim() || '');
  const [gsiReady, setGsiReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [configChecked, setConfigChecked] = useState<boolean>(() => Boolean((import.meta as any).env?.VITE_GOOGLE_CLIENT_ID?.trim()));

  useEffect(() => {
    if (clientId) {
      setConfigChecked(true);
      return;
    }
    let cancelled = false;
    fetchGoogleAuthConfig()
      .then((cfg) => {
        if (!cancelled && cfg?.clientId) {
          setClientId(cfg.clientId.trim());
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setConfigChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let cancelled = false;

    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !containerRef.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: { credential?: string }) => {
            if (!response?.credential) {
              onError('Google sign-in did not return a valid credential.');
              return;
            }
            setSubmitting(true);
            try {
              const data = await loginWithGoogle(response.credential, zoneId);
              onSuccess(data.user, data.token);
            } catch (err: any) {
              onError(err.message || 'Google sign-in failed.');
            } finally {
              setSubmitting(false);
            }
          }
        });

        containerRef.current.innerHTML = '';
        const width = Math.min(Math.max(containerRef.current.offsetWidth || 320, 220), 400);
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width
        });
        setGsiReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setGsiReady(false);
          onError(err.message || 'Unable to initialize Google Sign-In.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, theme, zoneId]);

  if (submitting) {
    return (
      <div
        className="btn btn-secondary"
        style={{ width: '100%', minHeight: 40, justifyContent: 'center', fontSize: 12.5 }}
      >
        <Loader2 size={14} className="spin-anim" />
        <span>Verifying Google account...</span>
      </div>
    );
  }

  return (
    <div style={{ width: '100%' }}>
      {clientId && (
        <div
          ref={containerRef}
          style={{
            width: '100%',
            display: gsiReady ? 'flex' : 'none',
            justifyContent: 'center',
            minHeight: 40
          }}
        />
      )}

      {(!clientId || !gsiReady) && (
        <button
          type="button"
          onClick={() => {
            if (!clientId && configChecked) {
              onError(
                'Google OAuth is not configured on this environment yet. Set VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID to activate Google Sign-In.'
              );
            }
          }}
          className="btn btn-secondary"
          style={{
            width: '100%',
            minHeight: 40,
            justifyContent: 'center',
            gap: 9,
            fontSize: 12.5,
            fontWeight: 600
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>
      )}
    </div>
  );
};
