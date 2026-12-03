import { useState } from 'react';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';
import { validateContactDetails } from '../lib/account.js';

export default function AccountModal({ savedAccount, onSaveAccount, onClose }) {
  const [fullName, setFullName] = useState(savedAccount?.fullName ?? '');
  const [contactNumber, setContactNumber] = useState(savedAccount?.contactNumber ?? '');
  const [email, setEmail] = useState(savedAccount?.email ?? '');
  const [authProvider, setAuthProvider] = useState(savedAccount?.authProvider ?? 'manual');
  const [touched, setTouched] = useState({ fullName: false, contactNumber: false, email: false });
  const [statusNotice, setStatusNotice] = useState('');

  const validation = validateContactDetails({ fullName, contactNumber, email });

  function markTouched(field) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setTouched({ fullName: true, contactNumber: true, email: true });
    if (!validation.valid) {
      return;
    }
    onSaveAccount({
      ...validation.normalized,
      authProvider,
    });
    setStatusNotice('Contact details saved for your next booking.');
  }

  async function handleGoogleContinue() {
    setStatusNotice('');
    if (typeof window !== 'undefined' && typeof window.portexGoogleAuth === 'function') {
      try {
        const profile = await window.portexGoogleAuth();
        if (profile?.name) setFullName(profile.name);
        if (profile?.email) setEmail(profile.email);
        if (profile?.phone) setContactNumber(profile.phone);
        setAuthProvider('google');
        setTouched({ fullName: true, contactNumber: true, email: true });
        if (!profile?.phone) {
          setStatusNotice('Google account connected. Enter your 10-digit mobile number to finish.');
        }
        return;
      } catch (error) {
        setStatusNotice(error instanceof Error ? error.message : 'Unable to connect Google sign-in.');
        return;
      }
    }
    setStatusNotice('Google sign-in is not configured in this preview. Enter and save your details above to continue.');
  }

  return (
    <Modal eyebrow="PORTEX ACCOUNT" title="Welcome to Portex" subtitle="Save your details for a faster checkout." onClose={onClose}>
      <div className="account-prompt">
        <p className="account-prompt__lead">
          Add your contact details once to speed up ride and delivery bookings.
        </p>

        <form className="account-form" onSubmit={handleSubmit} noValidate>
          <label className="account-field">
            <span>Full Name</span>
            <input
              type="text"
              autoComplete="name"
              placeholder="Aarav Sharma"
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                setStatusNotice('');
              }}
              onBlur={() => markTouched('fullName')}
              required
            />
            {touched.fullName && validation.errors.fullName ? (
              <small className="account-field__error">{validation.errors.fullName}</small>
            ) : null}
          </label>

          <label className="account-field">
            <span>Contact Number</span>
            <div className="phone-input">
              <span className="phone-input__prefix">+91</span>
              <input
                type="tel"
                autoComplete="tel"
                inputMode="numeric"
                placeholder="98765 43210"
                value={contactNumber}
                onChange={(event) => {
                  setContactNumber(event.target.value);
                  setStatusNotice('');
                }}
                onBlur={() => markTouched('contactNumber')}
                required
              />
            </div>
            {touched.contactNumber && validation.errors.contactNumber ? (
              <small className="account-field__error">{validation.errors.contactNumber}</small>
            ) : null}
          </label>

          <label className="account-field">
            <span>Email ID</span>
            <input
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setStatusNotice('');
              }}
              onBlur={() => markTouched('email')}
              required
            />
            {touched.email && validation.errors.email ? (
              <small className="account-field__error">{validation.errors.email}</small>
            ) : null}
          </label>

          <button
            className="button button--primary button--full"
            type="submit"
            disabled={!validation.valid}
          >
            {savedAccount ? 'Update details' : 'Save details'} <Icon name="arrow" size={16} />
          </button>
        </form>

        <div className="modal-divider"><span>or</span></div>

        <button
          className="button button--outline button--full google-button"
          type="button"
          onClick={handleGoogleContinue}
        >
          <span className="google-button__mark" aria-hidden="true">G</span>
          Continue with Google
        </button>

        {statusNotice ? (
          <output className="account-status">{statusNotice}</output>
        ) : null}
      </div>
    </Modal>
  );
}
