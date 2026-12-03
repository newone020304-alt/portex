const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ACCOUNT_STORAGE_KEY = 'portex.account.v1';

export function normalizeIndianPhone(value) {
  const compact = String(value ?? '').replace(/[\s()-]/g, '');
  if (compact.startsWith('+91')) {
    return compact.slice(3);
  }
  if (compact.length === 12 && compact.startsWith('91')) {
    return compact.slice(2);
  }
  if (compact.length === 11 && compact.startsWith('0')) {
    return compact.slice(1);
  }
  return compact;
}

export function formatIndianPhoneDisplay(digits) {
  const normalized = normalizeIndianPhone(digits);
  return normalized ? `+91 ${normalized}` : '';
}

export function validateContactDetails({ fullName, contactNumber, email }) {
  const trimmedName = String(fullName ?? '').trim();
  const normalizedPhone = normalizeIndianPhone(contactNumber);
  const trimmedEmail = String(email ?? '').trim();

  const errors = {
    fullName: trimmedName.length >= 2 ? '' : 'Enter your full name (at least 2 characters).',
    contactNumber: INDIAN_MOBILE_PATTERN.test(normalizedPhone)
      ? ''
      : 'Enter a valid 10-digit Indian mobile number.',
    email: EMAIL_PATTERN.test(trimmedEmail) ? '' : 'Enter a valid email address.',
  };

  return {
    valid: !errors.fullName && !errors.contactNumber && !errors.email,
    errors,
    normalized: {
      fullName: trimmedName,
      contactNumber: normalizedPhone,
      email: trimmedEmail,
    },
  };
}

export function loadSavedAccount(storage) {
  if (!storage) {
    return null;
  }
  const raw = storage.getItem(ACCOUNT_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    const result = validateContactDetails({
      fullName: parsed?.fullName ?? '',
      contactNumber: parsed?.contactNumber ?? '',
      email: parsed?.email ?? '',
    });
    if (!result.valid) {
      return null;
    }
    return {
      ...result.normalized,
      authProvider: parsed?.authProvider === 'google' ? 'google' : 'manual',
    };
  } catch {
    storage.removeItem(ACCOUNT_STORAGE_KEY);
    return null;
  }
}

export function saveAccountDetails(storage, details) {
  const validation = validateContactDetails(details);
  if (!validation.valid) {
    const firstError = validation.errors.fullName || validation.errors.contactNumber || validation.errors.email;
    throw new Error(firstError);
  }
  const record = {
    ...validation.normalized,
    authProvider: details.authProvider === 'google' ? 'google' : 'manual',
  };
  if (storage) {
    storage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(record));
  }
  return record;
}
