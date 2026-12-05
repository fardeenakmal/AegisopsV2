export interface SignInErrors {
  identifier?: string;
  password?: string;
}

export interface RegisterErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9]{10,15}$/;

export function validateSignIn(identifier: string, password: string): SignInErrors {
  const errors: SignInErrors = {};
  const cleanId = identifier.trim();

  if (!cleanId) {
    errors.identifier = 'Username or email is required.';
  } else if (cleanId.length < 2) {
    errors.identifier = 'Enter at least 2 characters.';
  } else if (cleanId.includes('@') && !EMAIL_RE.test(cleanId)) {
    errors.identifier = 'Enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  return errors;
}

export function validateRegister(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): RegisterErrors {
  const errors: RegisterErrors = {};
  const name = input.fullName.trim();
  const email = input.email.trim();
  const compactPhone = input.phone.replace(/[\s()-]/g, '');

  if (!name) {
    errors.fullName = 'Full name is required.';
  } else if (name.length < 2 || name.length > 100) {
    errors.fullName = 'Full name must be 2 to 100 characters.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address (e.g. name@example.in).';
  }

  if (compactPhone && !PHONE_RE.test(compactPhone)) {
    errors.phone = 'Enter a valid 10 to 15 digit phone number.';
  }

  if (!input.password) {
    errors.password = 'Password is required.';
  } else if (input.password.length < 8) {
    errors.password = 'Minimum 8 characters required.';
  } else if (!/[A-Za-z]/.test(input.password) || !/[0-9]/.test(input.password)) {
    errors.password = 'Include both letters and at least one number.';
  }

  return errors;
}

export function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: '', color: 'var(--border-subtle)' };
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'var(--status-critical)' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'var(--status-high)' };
  if (score === 3) return { score: 3, label: 'Good', color: 'var(--accent-cyan)' };
  return { score: 4, label: 'Strong', color: 'var(--tiranga-green)' };
}
