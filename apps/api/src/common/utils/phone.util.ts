/**
 * Normalizes and validates Indian mobile phone numbers into E.164 (+91XXXXXXXXXX).
 * Accepts 10-digit numbers starting with 6-9, with optional 0, 91, or +91 prefix
 * and optional spaces/hyphens.
 */
export function normalizeIndianPhone(input: string): string | null {
  const cleaned = input.replace(/[\s()-]/g, '');
  let digits = cleaned;

  if (digits.startsWith('+91')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(digits)) {
    return null;
  }

  return `+91${digits}`;
}

export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

export function isEmailInput(input: string): boolean {
  return input.includes('@');
}

