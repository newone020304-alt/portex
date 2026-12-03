import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';
import { validateContactDetails } from '../lib/account.js';

export default function AccountModal({
  savedAccount,
  user,
  onSaveAccount,
  onSignOut,
  onGoogleSignIn,
  isGoogleSignInLoading,
  isGsiReady,
  authError,
  onClose,
}) {
  const [fullName, setFullName] = useState(savedAccount?.fullName ?? user?.name ?? '');
  const [contactNumber, setContactNumber] = useState(savedAccount?.contactNumber ?? '');
  const [email, setEmail] = useState(savedAccount?.email ?? user?.email ?? '');
  const [authProvider, setAuthProvider] = useState(savedAccount?.authProvider ?? 'manual');
  const [touched, setTouched] = useState({ fullName: false, contactNumber: false, email: false });
  const [statusNotice, setStatusNotice] = useState('');
  const [hasRenderedGoogleBtn, setHasRenderedGoogleBtn] = useState(false);
  const googleBtnRef = useRef(null);

  const validation = validateContactDetails({ fullName, contactNumber, email });

  useEffect(() => {
    if (savedAccount?.fullName || user?.name) setFullName(savedAccount?.fullName || user.name);
    if (savedAccount?.contactNumber) setContactNumber(savedAccount.contactNumber);
    if (savedAccount?.email || user?.email) setEmail(savedAccount?.email || user.email);
    if (savedAccount?.authProvider) setAuthProvider(savedAccount.authProvider);
  }, [savedAccount, user]);

  // Mount the official Google Sign-In button when GSI script is initialized
  useEffect(() => {
    if (!isGsiReady || !googleBtnRef.current) return;
    const gsi = typeof window !== 'undefined' ? window.google?.accounts?.id : null;
    if (!gsi) return;
    try {
      googleBtnRef.current.innerHTML = '';
      gsi.renderButton(googleBtnRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: Math.min(360, googleBtnRef.current.offsetWidth || 340),
      });
      setHasRenderedGoogleBtn(true);
    } catch {
      setHasRenderedGoogleBtn(false);
    }
  }, [isGsiReady, user?.isGoogleVerified]);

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

  return (
    <Modal eyebrow="PORTEX ACCOUNT" title="Welcome to Portex" subtitle="Save your details for a faster checkout." onClose={onClose}>
      <div className="account-prompt">
        <p className="account-prompt__lead">
          {user?.isGoogleVerified && !savedAccount?.contactNumber
            ? `Signed in with Google as ${user.email}. Add your 10-digit mobile number below to complete booking.`
            : 'Add your contact details once to prepare future requests.'}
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
            {savedAccount?.contactNumber ? 'Update details' : 'Save details'} <Icon name="arrow" size={16} />
          </button>
        </form>

        <div className="modal-divider"><span>or</span></div>

        <div
          ref={googleBtnRef}
          style={{ display: hasRenderedGoogleBtn && !user?.isGoogleVerified ? 'flex' : 'none', justifyContent: 'center', minHeight: 42 }}
        />

        {(!hasRenderedGoogleBtn || user?.isGoogleVerified) ? (
          <button
            className="button button--outline button--full google-button"
            type="button"
            onClick={onGoogleSignIn}
            disabled={isGoogleSignInLoading}
          >
            <span className="google-button__mark" aria-hidden="true">G</span>
            {isGoogleSignInLoading
              ? 'Connecting to Google…'
              : user?.isGoogleVerified
                ? `Connected as ${user.email}`
                : 'Continue with Google'}
          </button>
        ) : null}

        {authError ? <output className="account-status account-status--error" role="alert">{authError}</output> : null}
        {statusNotice ? (
          <output className="account-status">{statusNotice}</output>
        ) : null}
        {user ? <button className="text-action account-signout" type="button" onClick={onSignOut}>Sign out</button> : null}
      </div>
    </Modal>
  );
}
