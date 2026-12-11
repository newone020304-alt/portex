'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Car,
  HelpCircle,
  Mail,
  Phone,
  ShieldCheck,
  Truck,
  User,
  Hash,
  Route,
  Package,
} from 'lucide-react';
import { PortexBrandMark } from '@/components/common/PortexBrandMark';
import {
  DELHI_VEHICLE_TYPES,
  SERVICE_CATEGORIES,
} from '@/config/services';
import { type RegisterDriverPayload, type DriverAuthResponse } from '@/services/driverService';
import type { ServiceCategoryId } from '@/types/driver';

interface OnboardingViewProps {
  onRegister: (payload: RegisterDriverPayload) => Promise<unknown>;
  onSignIn: (identifier: string) => Promise<DriverAuthResponse>;
  onSignInGoogle: (idToken: string) => Promise<DriverAuthResponse>;
}

const CATEGORY_ICONS: Record<ServiceCategoryId, typeof Car> = {
  ride: Car,
  'in-city-logistics': Truck,
  outstation: Route,
  'outstation-logistics': Package,
};

export function OnboardingView({
  onRegister,
  onSignIn,
  onSignInGoogle,
}: OnboardingViewProps) {
  const [mode, setMode] = useState<'register' | 'signin'>('register');
  const [selectedCategory, setSelectedCategory] =
    useState<ServiceCategoryId>('in-city-logistics');
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    vehicleType: 'TATA_ACE',
    vehicleModel: '',
    registrationNumber: '',
    drivingLicense: '',
    rcNumber: '',
  });
  const [error, setError] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleToken, setGoogleToken] = useState('');
  const [googleStatus, setGoogleStatus] = useState('');
  const [googleButton, setGoogleButton] = useState<HTMLDivElement | null>(null);

  const categoryVehicles = useMemo(
    () =>
      DELHI_VEHICLE_TYPES.filter((v) => v.serviceTags.includes(selectedCategory)),
    [selectedCategory],
  );

  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId || !googleButton) return;
    const initialize = () => {
      const google = (window as any).google;
      if (!google?.accounts?.id) return;
      google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }: { credential: string }) => {
          setError('');
          setGoogleStatus('Checking Google account…');
          try {
            const auth = await onSignInGoogle(credential);
            if (auth.registrationRequired) {
              setGoogleToken(credential);
              setFormData((prev) => ({ ...prev, email: auth.identity?.email || '', name: auth.identity?.name || prev.name }));
              setGoogleStatus(`Google verified: ${auth.identity?.email}. Complete your driver details.`);
              setMode('register');
            } else {
              setGoogleStatus('Signed in with Google.');
            }
          } catch (err) {
            setGoogleStatus('');
            setError(err instanceof Error ? err.message : 'Google sign-in failed.');
          }
        },
      });
      google.accounts.id.renderButton(googleButton, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 320 });
    };
    const existing = document.querySelector<HTMLScriptElement>('script[data-portex-google-gsi]');
    if ((window as any).google?.accounts?.id) initialize();
    else if (existing) existing.addEventListener('load', initialize, { once: true });
    else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.portexGoogleGsi = 'true';
      script.onload = initialize;
      document.head.appendChild(script);
    }
  }, [googleButton, onSignInGoogle]);

  const handleSelectCategory = (catId: ServiceCategoryId) => {
    setSelectedCategory(catId);
    const nextVehicles = DELHI_VEHICLE_TYPES.filter((v) =>
      v.serviceTags.includes(catId),
    );
    const currentStillEligible = nextVehicles.some(
      (v) => v.type === formData.vehicleType,
    );
    if (!currentStillEligible && nextVehicles[0]) {
      setFormData((prev) => ({ ...prev, vehicleType: nextVehicles[0].type }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signin') {
      const identifier = formData.phone.trim();
      if (!identifier) {
        setError('Enter your registered mobile number, email, or Driver ID.');
        return;
      }
      setIsSubmitting(true);
      try {
        await onSignIn(identifier);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to sign in. Check your mobile number, email, or Driver ID.',
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Registration validation
    const cleanPhone = formData.phone.replace(/\D/g, '').slice(-10);
    if (!formData.name.trim()) {
      setError('Driver name is required.');
      return;
    }
    if (cleanPhone.length !== 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (!formData.registrationNumber.trim()) {
      setError('Vehicle registration number is required.');
      return;
    }
    if (!formData.drivingLicense.trim()) {
      setError('Driving License number is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onRegister({
        name: formData.name.trim(),
        phone: `+91${cleanPhone}`,
        email: formData.email.trim(),
        aadhaar: formData.drivingLicense.trim(),
        vehicleType: formData.vehicleType,
        vehicleModel:
          formData.vehicleModel.trim() || formData.vehicleType.replace(/_/g, ' '),
        registrationNumber: formData.registrationNumber.trim().toUpperCase(),
        ...(googleToken ? { idToken: googleToken } : {}),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete registration. Check API connection.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-background antialiased">
      <div className="max-w-md mx-auto px-4 pt-5 pb-10 flex flex-col gap-5">
        {/* 1. Brand Header */}
        <header className="flex items-center justify-between">
          <PortexBrandMark titleClassName="text-on-surface" />
          <button
            type="button"
            onClick={() => setShowHelp((prev) => !prev)}
            className="bg-surface-container-lowest text-primary-container px-3 py-1.5 rounded-full shadow-sm border border-outline-variant/40 flex items-center gap-1.5 hover:bg-surface-container transition-colors active:scale-95"
          >
            <HelpCircle className="w-4 h-4" />
            <span className="text-[12px] font-medium">Help</span>
          </button>
        </header>

        {showHelp ? (
          <div className="bg-surface-container-lowest rounded-xl p-3.5 border border-outline-variant/40 text-[13px] text-on-surface-variant">
            Need support activating your vehicle? Call Delhi NCR Partner Desk at{' '}
            <strong className="text-primary-container">+91 11 4000 7678</strong>.
          </div>
        ) : null}

        {/* 2. Welcome Hero */}
        <section className="pt-1">
          <h1 className="text-[28px] leading-[34px] tracking-[-0.02em] font-bold text-on-surface">
            Welcome, Partner <span aria-hidden="true">👋</span>
          </h1>
          <p className="text-[14px] leading-[20px] text-on-surface-variant mt-1">
            Sign in or register your vehicle to start taking trips.
          </p>
        </section>

        {/* 3. Mode Switcher Tabs */}
        <div
          aria-label="Portal Mode"
          role="tablist"
          className="bg-surface-container-high p-1 rounded-xl flex items-center gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => {
              setError('');
              setMode('signin');
            }}
            className={`flex-1 py-2.5 px-3 rounded-lg transition-all duration-200 ${
              mode === 'signin'
                ? 'text-[15px] font-semibold bg-surface-container-lowest text-primary-container shadow-sm'
                : 'text-[12px] font-medium text-on-surface-variant'
            }`}
          >
            Driver Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setError('');
              setMode('register');
            }}
            className={`flex-1 py-2.5 px-3 rounded-lg transition-all duration-200 ${
              mode === 'register'
                ? 'text-[15px] font-semibold bg-surface-container-lowest text-primary-container shadow-sm'
                : 'text-[12px] font-medium text-on-surface-variant'
            }`}
          >
            New Registration
          </button>
        </div>

        {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? (
          <section className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-sm flex flex-col items-center gap-2">
            <div ref={setGoogleButton} />
            <p className="text-[12px] text-on-surface-variant text-center">
              {googleStatus || 'Optional: Continue with Google to prefill details or sign in faster.'}
            </p>
          </section>
        ) : null}

        {/* 4. Driver & Vehicle Details Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/30 flex flex-col gap-4"
        >
          {error ? (
            <p
              role="alert"
              className="p-3 rounded-xl bg-error-container text-on-error-container text-[13px] font-medium"
            >
              {error}
            </p>
          ) : null}

          {mode === 'register' ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-on-surface" htmlFor="driver-name">
                  Driver Name
                </label>
                <div className="relative flex items-center">
                  <User className="w-[18px] h-[18px] absolute left-3.5 text-on-surface-variant pointer-events-none" />
                  <input
                    id="driver-name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Rajesh Kumar"
                    className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none transition-colors"
                  />
                </div>
              </div>
            </>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-on-surface" htmlFor="driver-phone">
              {mode === 'signin' ? 'Mobile Number, Email, or Driver ID' : 'Mobile Number'}
            </label>
            <div className="relative flex items-center">
              <Phone className="w-[18px] h-[18px] absolute left-3.5 text-on-surface-variant pointer-events-none" />
              <input
                id="driver-phone"
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder={mode === 'signin' ? '+91 98117 97407 or rajesh@portex.in' : '+91 98117 97407'}
                className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none transition-colors"
              />
            </div>
          </div>

          {mode === 'register' ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-on-surface" htmlFor="driver-email">
                  Email Address
                </label>
                <div className="relative flex items-center">
                  <Mail className="w-[18px] h-[18px] absolute left-3.5 text-on-surface-variant pointer-events-none" />
                  <input
                    id="driver-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="rajesh.delhi@portex.in"
                    className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Vehicle Category Selector */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-medium text-on-surface">
                  Vehicle Category
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {SERVICE_CATEGORIES.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat.id];
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectCategory(cat.id)}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all active:scale-95 text-left ${
                          active
                            ? 'border-primary-container bg-primary-fixed text-primary-container'
                            : 'border-outline-variant/60 bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        <span className="text-[12px] font-medium truncate">{cat.title}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Specific Vehicle Class for Selected Category */}
                <select
                  aria-label="Specific vehicle class"
                  value={formData.vehicleType}
                  onChange={(e) =>
                    setFormData({ ...formData, vehicleType: e.target.value })
                  }
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant/60 text-[13px] font-medium text-on-surface focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none"
                >
                  {categoryVehicles.map((v) => (
                    <option key={v.type} value={v.type}>
                      {v.name} ({v.capacity} · {v.baseFare} base)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-on-surface" htmlFor="vehicle-model">
                  Vehicle Name &amp; Model
                </label>
                <div className="relative flex items-center">
                  <Truck className="w-[18px] h-[18px] absolute left-3.5 text-on-surface-variant pointer-events-none" />
                  <input
                    id="vehicle-model"
                    type="text"
                    value={formData.vehicleModel}
                    onChange={(e) =>
                      setFormData({ ...formData, vehicleModel: e.target.value })
                    }
                    placeholder="Tata Ace Gold / Bajaj Maxima"
                    className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-on-surface" htmlFor="vehicle-number">
                  Vehicle Number
                </label>
                <div className="relative flex items-center">
                  <Hash className="w-[18px] h-[18px] absolute left-3.5 text-on-surface-variant pointer-events-none" />
                  <input
                    id="vehicle-number"
                    type="text"
                    value={formData.registrationNumber}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        registrationNumber: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="DL 01 AB 4821"
                    className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-medium text-on-surface" htmlFor="dl-number">
                    Driving License
                  </label>
                  <input
                    id="dl-number"
                    type="text"
                    value={formData.drivingLicense}
                    onChange={(e) =>
                      setFormData({ ...formData, drivingLicense: e.target.value })
                    }
                    placeholder="DL-14201100123"
                    className="w-full h-12 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface placeholder:text-outline focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-medium text-on-surface" htmlFor="rc-number">
                    RC Number <span className="text-outline">(Optional)</span>
                  </label>
                  <input
                    id="rc-number"
                    type="text"
                    value={formData.rcNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, rcNumber: e.target.value })
                    }
                    placeholder="RC-998821"
                    className="w-full h-12 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface placeholder:text-outline focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none transition-colors"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-lg bg-surface-container-low p-3 text-[13px] text-on-surface-variant">
              Sign in with your registered mobile number, email, or Driver ID{process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? ', or use the optional Google button above' : ''}.
            </div>
          )}

          {/* 5. Primary CTA */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 w-full h-12 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-on-primary text-[16px] font-semibold flex items-center justify-center gap-2 shadow-md hover:opacity-95 active:scale-95 transition-all duration-200 disabled:opacity-60"
          >
            <span>
              {isSubmitting
                ? 'Connecting…'
                : mode === 'signin'
                  ? 'Sign In →'
                  : 'Register & Continue →'}
            </span>
          </button>
        </form>

        {/* 6. Secondary Footer */}
        <footer className="flex flex-col items-center gap-3 pt-1 text-center">
          <button
            type="button"
            onClick={() => {
              setError('');
              setMode(mode === 'register' ? 'signin' : 'register');
            }}
            className="text-[12px] font-medium text-primary-container hover:underline"
          >
            {mode === 'register'
              ? 'Already registered? Sign in with Partner ID'
              : 'New partner? Register your vehicle'}
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-fixed/40 text-tertiary">
            <ShieldCheck className="w-[15px] h-[15px]" />
            <span className="text-[11px] font-medium">
              Verified Partner Portal · 256-bit encrypted
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
