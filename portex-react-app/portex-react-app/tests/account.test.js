import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIndianPhoneDisplay,
  loadSavedAccount,
  normalizeIndianPhone,
  saveAccountDetails,
  validateContactDetails,
} from '../src/lib/account.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

test('normalizeIndianPhone strips +91, 91, leading 0, and formatting characters', () => {
  assert.equal(normalizeIndianPhone('+91 98765-43210'), '9876543210');
  assert.equal(normalizeIndianPhone('919876543210'), '9876543210');
  assert.equal(normalizeIndianPhone('09876543210'), '9876543210');
  assert.equal(formatIndianPhoneDisplay('9876543210'), '+91 9876543210');
});

test('validateContactDetails enforces name, 10-digit Indian mobile, and email', () => {
  const valid = validateContactDetails({
    fullName: 'Aarav Sharma',
    contactNumber: '+91 98765 43210',
    email: 'aarav@example.com',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.normalized.contactNumber, '9876543210');

  const invalid = validateContactDetails({
    fullName: 'A',
    contactNumber: '1234567890',
    email: 'not-an-email',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.contactNumber);
  assert.ok(invalid.errors.email);
});

test('saveAccountDetails persists and loadSavedAccount restores valid contact info', () => {
  const storage = createMemoryStorage();
  const saved = saveAccountDetails(storage, {
    fullName: 'Priya Verma',
    contactNumber: '9811122233',
    email: 'priya@portex.in',
  });
  assert.equal(saved.authProvider, 'manual');

  const loaded = loadSavedAccount(storage);
  assert.deepEqual(loaded, {
    fullName: 'Priya Verma',
    contactNumber: '9811122233',
    email: 'priya@portex.in',
    authProvider: 'manual',
  });
});
