export const SCHOOL_EMAIL = /^[^@\s\u0000-\u001f\u007f]+@foonyewsa\.edu\.my$/i;
export const SCHOOL_EMAIL_HINT =
  'Enter your school email ending in @foonyewsa.edu.my.';
export function isSchoolEmail(value: string): boolean {
  return value.trim() === value && SCHOOL_EMAIL.test(value);
}
export function studentId(email: string): string | null {
  return isSchoolEmail(email)
    ? (/^sa([0-9]{6})@/i.exec(email)?.[1] ?? null)
    : null;
}
export function passwordError(password: string): string | undefined {
  if (password.length < 8) return 'Use at least 8 characters.';
  if (password.length > 128) return 'Use no more than 128 characters.';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))
    return 'Include at least one letter (A–Z) and one number (0–9).';
}

export function validPassword(password: string): boolean {
  return passwordError(password) === undefined;
}
export function errorMessage(error: unknown): string {
  return typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
    ? error.message
    : 'Something went wrong. Please try again.';
}

export const SCHOOL_EMAIL_SUFFIX = '@foonyewsa.edu.my';

export function schoolEmailInput(value: string) {
  const trimmed = value.trim();
  return isSchoolEmail(trimmed)
    ? trimmed.slice(0, -SCHOOL_EMAIL_SUFFIX.length)
    : value;
}

export function completeSchoolEmail(input: string) {
  const value = normalizeEmail(input);
  return value.includes('@') ? value : value + SCHOOL_EMAIL_SUFFIX;
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}
export function validOtp(token: string) {
  return /^[0-9]{6}$/.test(token) && token.length === 6;
}
