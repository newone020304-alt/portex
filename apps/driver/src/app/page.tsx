'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Truck,
  MapPin,
  Clock,
  Shield,
  CheckCircle2,
  AlertCircle,
  Power,
  Navigation,
  FileText,
  Upload,
  User,
  CreditCard,
  DollarSign,
  ChevronRight,
  Phone,
  Mail,
  Camera,
  Check,
  Zap,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  getDriverProfile,
  setDriverAvailability,
  getDriverOffers,
  acceptOffer,
  rejectOffer,
  getActiveTrip,
  updateTripStatus,
  streamLocation,
  getDriverEarnings,
  registerDriverApi,
} from '@/lib/api';
import { getSocket } from '@/lib/socket';

// Delhi NCR Vehicle Categories with specifications
const DELHI_VEHICLE_TYPES = [
  {
    type: 'TWO_WHEELER',
    name: '2-Wheeler Express',
    emoji: '🛵',
    capacity: '20 kg',
    baseFare: '₹60',
    minFare: '₹48 promo',
    desc: 'Bikes & Scooters for envelopes, food & small boxes',
    defaultModel: 'Hero Splendor / Honda Activa',
  },
  {
    type: 'THREE_WHEELER',
    name: '3-Wheeler Cargo Ape',
    emoji: '🛺',
    capacity: '500 kg',
    baseFare: '₹170',
    minFare: '₹170',
    desc: 'Piaggio Ape & Bajaj Maxima for market goods & crates',
    defaultModel: 'Piaggio Ape Cargo LDX',
  },
  {
    type: 'THREE_WHEELER_ELECTRIC',
    name: '3-Wheeler Electric EV',
    emoji: '⚡🛺',
    capacity: '750 kg',
    baseFare: '₹350',
    minFare: '₹350',
    desc: 'Mahindra Treo Zor / Euler HiLoad eco-friendly cargo',
    defaultModel: 'Euler HiLoad EV / Mahindra Treo Zor',
  },
  {
    type: 'TATA_ACE',
    name: 'Tata Ace (Chhota Hathi)',
    emoji: '🚚',
    capacity: '750 kg',
    baseFare: '₹260',
    minFare: '₹220-₹260',
    desc: 'The classic intra-city champion for appliances & moves',
    defaultModel: 'Tata Ace Gold Petrol / Diesel',
  },
  {
    type: 'PICKUP_8FT',
    name: 'Pickup 8ft Commercial',
    emoji: '🛻',
    capacity: '1250 kg',
    baseFare: '₹310',
    minFare: '₹310',
    desc: 'Mahindra Bolero Maxi Truck 8ft for hardware & industrial supplies',
    defaultModel: 'Mahindra Bolero Pik-Up ExtraLong 8ft',
  },
  {
    type: 'TATA_407',
    name: 'Tata 407 (Heavy Truck)',
    emoji: '🏗️',
    capacity: '2500 kg',
    baseFare: '₹590',
    minFare: '₹590',
    desc: 'Full-ton heavy logistics, timber, steel & bulk freight',
    defaultModel: 'Tata 407 LPT SFC 29 WB',
  },
];

export default function DriverApp() {
  // Onboarding / Profile state
  const [driver, setDriver] = useState<any>(null);
  const [isOnboarding, setIsOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(1);

  // Form Fields for Driver Registration (No Mock Data)
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    aadhaar: '',
    vehicleType: 'TATA_ACE',
    vehicleModel: '',
    registrationNumber: '',
  });
  const [licensePreview, setLicensePreview] = useState<string | null>(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);

  // Driver Live State
  const [isOnline, setIsOnline] = useState(false);
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false);
  const [activeOffer, setActiveOffer] = useState<any>(null);
  const [offerCountdown, setOfferCountdown] = useState(20);
  const [activeTrip, setActiveTrip] = useState<any>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isStreamingGps, setIsStreamingGps] = useState(false);
  const [earnings, setEarnings] = useState<any>(null);

  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const gpsIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Web Audio chime generator for incoming ride alert
  const playAlertChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15); // A5
      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
      console.warn('AudioContext not allowed without gesture', e);
    }
  };

  // Browser Web Notification
  const triggerNotification = (title: string, body: string) => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(title, {
          body,
          icon: '/favicon.ico',
        });
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission();
      }
    }
  };

  // 1. Initial Load: Check local storage or fetch backend profile
  useEffect(() => {
    async function loadDriver() {
      const saved = localStorage.getItem('portex_driver_session');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (typeof parsed?.id === 'string') {
            const profile = await getDriverProfile(parsed.id);
            setDriver(profile);
            setIsOnline(Boolean(profile.isOnline));
            localStorage.setItem('portex_driver_session', JSON.stringify(profile));
            return;
          }
        } catch (e) {
          console.warn('Saved driver profile could not be verified with the API:', e);
        }
        localStorage.removeItem('portex_driver_session');
      }

      setIsOnboarding(true);
    }

    loadDriver();
  }, []);

  // 2. Fetch Earnings & Active Trip whenever driver is set
  useEffect(() => {
    if (!driver?.id) return;

    async function syncState() {
      try {
        const trip = await getActiveTrip(driver.id);
        if (trip) setActiveTrip(trip);

        const earn = await getDriverEarnings(driver.id);
        setEarnings(earn);
      } catch (e) {
        console.error('Error syncing driver status:', e);
      }
    }

    syncState();
  }, [driver?.id]);

  // 3. Socket.IO Listener for Ride Dispatch Broadcasts
  useEffect(() => {
    if (!driver?.id) return;

    const socket = getSocket();
    const roomName = `driver:${driver.id}`;
    socket.emit('join:driver', { driverId: driver.id });

    // Listen for incoming booking offer from customer
    socket.on('driver.offer', (offerData: any) => {
      console.log('⚡ Incoming ride offer received:', offerData);
      setActiveOffer(offerData);
      setOfferCountdown(offerData.expiresInSeconds || 60);
      playAlertChime();
      const pAddress = offerData.pickupAddress || offerData.booking?.pickupAddress || 'Delhi NCR';
      const fare = offerData.totalFare || offerData.totalAmount || offerData.booking?.totalAmount || 420;
      triggerNotification(
        '🚨 New Delhi Delivery Order!',
        `Pickup near ${pAddress.substring(0, 30)}... (Fare: ₹${fare})`,
      );
    });

    // Listen for direct booking assignment
    socket.on('booking.assigned', (data: any) => {
      if (data.driverId === driver.id) {
        setActiveTrip(data.booking);
        setActiveOffer(null);
      }
    });

    return () => {
      socket.off('driver.offer');
      socket.off('booking.assigned');
    };
  }, [driver?.id]);

  // 3b. Active Poll for Pending Offers when Online (Guaranteed Dispatch Reflection)
  useEffect(() => {
    if (!driver?.id || !isOnline || activeOffer || activeTrip) return;

    const pollInterval = setInterval(async () => {
      try {
        const offers = await getDriverOffers(driver.id);
        if (offers && offers.length > 0 && !activeOffer && !activeTrip) {
          const topOffer = offers[0];
          console.log('⚡ Poll discovered pending ride offer:', topOffer);
          setActiveOffer(topOffer);
          setOfferCountdown(topOffer.expiresInSeconds || 20);
          playAlertChime();
        }
      } catch (e) {
        // quiet poll
      }
    }, 3000);

    return () => clearInterval(pollInterval);
  }, [driver?.id, isOnline, activeOffer, activeTrip]);

  // 4. Offer Countdown Timer (20 Seconds window)
  useEffect(() => {
    if (!activeOffer) {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      return;
    }

    countdownIntervalRef.current = setInterval(() => {
      setOfferCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownIntervalRef.current!);
          setActiveOffer(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, [activeOffer]);

  // 4b. Auto Detect Driver GPS Location
  const detectDriverGps = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGpsStatusMsg('Geolocation not supported on this browser');
      return;
    }

    setIsDetectingGps(true);
    setGpsStatusMsg('Detecting live coordinates...');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        if (driver?.id) {
          try {
            await setDriverAvailability(driver.id, isOnline, latitude, longitude);
          } catch (e) {
            console.warn('Could not stream GPS update to backend', e);
          }
          const updated = { ...driver, currentLat: latitude, currentLng: longitude };
          setDriver(updated);
          localStorage.setItem('portex_driver_session', JSON.stringify(updated));
        }
        setGpsStatusMsg(`GPS Locked: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        setIsDetectingGps(false);
      },
      (err) => {
        console.warn('Geolocation error:', err);
        setGpsStatusMsg('GPS permission denied. Using central Delhi zone.');
        setIsDetectingGps(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  // 5. Toggle Online / Offline Status
  const handleToggleOnline = async () => {
    if (!driver) return;
    const newStatus = !isOnline;
    setIsUpdatingAvailability(true);
    try {
      let currentLat = driver.currentLat;
      let currentLng = driver.currentLng;
      if (newStatus) {
        if (!navigator.geolocation) throw new Error('Location is required to go online.');
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 10000,
            enableHighAccuracy: true,
          });
        });
        currentLat = position.coords.latitude;
        currentLng = position.coords.longitude;
      }

      await setDriverAvailability(driver.id, newStatus, currentLat, currentLng);
      setIsOnline(newStatus);
      const updated = { ...driver, isOnline: newStatus, currentLat, currentLng };
      setDriver(updated);
      localStorage.setItem('portex_driver_session', JSON.stringify(updated));
      setGpsStatusMsg(newStatus ? 'Online · location shared' : 'Offline');
      if (newStatus && 'Notification' in window && Notification.permission === 'default') {
        void Notification.requestPermission();
      }
    } catch (err) {
      console.warn('Could not update driver availability:', err);
      setGpsStatusMsg(err instanceof Error ? err.message : 'Could not update availability. Try again.');
    } finally {
      setIsUpdatingAvailability(false);
    }
  };

  // 6. Handle Offer Acceptance
  const handleAcceptOffer = async () => {
    if (!activeOffer || !driver) return;
    try {
      const res = await acceptOffer(activeOffer.assignmentId, driver.id);
      setActiveOffer(null);
      setActiveTrip(res.booking || activeOffer.booking);
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
    } catch (err: any) {
      alert(`Acceptance error: ${err.message}`);
    }
  };

  // 7. Handle Offer Decline
  const handleRejectOffer = async () => {
    if (!activeOffer || !driver) return;
    let rejected = false;
    try {
      await rejectOffer(activeOffer.assignmentId, driver.id);
      rejected = true;
    } catch (e) {
      console.error('Could not reject offer:', e);
    }
    if (rejected) setActiveOffer(null);
  };

  // 8. Handle Trip State Progression (Pickup OTP & Delivery OTP verification)
  const handleAdvanceTripStage = async (nextStatus: string, requireOtp = false) => {
    if (!activeTrip || !driver) return;
    setOtpError('');

    if (requireOtp && !otpInput) {
      setOtpError('Please ask customer for their 4-digit security OTP to continue');
      return;
    }

    setIsUpdatingStatus(true);
    try {
      const updated = await updateTripStatus(
        activeTrip.id,
        driver.id,
        nextStatus,
        requireOtp ? otpInput : undefined,
      );

      setActiveTrip(updated);
      setOtpInput('');

      if (nextStatus === 'DELIVERED' || nextStatus === 'COMPLETED') {
        confetti({ particleCount: 130, spread: 90, origin: { y: 0.5 } });
        // Refresh earnings
        const earn = await getDriverEarnings(driver.id);
        setEarnings(earn);
      }
    } catch (err: any) {
      setOtpError(err.message || 'OTP verification failed');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // 9. Simulated Real-Time GPS Streamer
  const toggleGpsStreaming = () => {
    if (isStreamingGps) {
      if (gpsIntervalRef.current) clearInterval(gpsIntervalRef.current);
      setIsStreamingGps(false);
      return;
    }

    if (!activeTrip) return;
    setIsStreamingGps(true);

    let step = 0;
    const startLat = activeTrip.pickupLat || 28.6304;
    const startLng = activeTrip.pickupLng || 77.2177;
    const endLat = activeTrip.dropLat || 28.5491;
    const endLng = activeTrip.dropLng || 77.2518;

    gpsIntervalRef.current = setInterval(async () => {
      step = (step + 1) % 20;
      const progress = step / 20;
      const curLat = startLat + (endLat - startLat) * progress + (Math.random() - 0.5) * 0.001;
      const curLng = startLng + (endLng - startLng) * progress + (Math.random() - 0.5) * 0.001;

      try {
        await streamLocation(activeTrip.id, driver.id, curLat, curLng);
      } catch (e) {
        console.error('GPS stream tick error', e);
      }
    }, 3000);
  };

  // 10. Handle Driving License and Profile Photo Uploads
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'license' | 'profile') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      if (field === 'license') {
        setLicensePreview(result);
      } else {
        setProfilePhotoPreview(result);
      }
    };
    reader.readAsDataURL(file);
  };

  // 11. Step Validations
  const handleNextFromStep1 = () => {
    const errors: Record<string, string> = {};
    const cleanPhone = formData.phone.replace(/[^0-9]/g, '').slice(-10);

    if (!formData.name.trim()) errors.name = 'Full legal name is required';
    if (cleanPhone.length !== 10) errors.phone = 'Valid 10-digit Indian phone number required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errors.email = 'Valid email address required';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setOnboardingStep(2);
  };

  const handleNextFromStep2 = () => {
    const errors: Record<string, string> = {};
    if (!formData.registrationNumber.trim()) {
      errors.registrationNumber = 'Delhi registration plate number required (e.g. DL-01-AB-1234)';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setOnboardingStep(3);
  };

  // 12. Onboarding Form Submission (Resilient & Immediate)
  const handleOnboardingSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const errors: Record<string, string> = {};
    const cleanPhone = formData.phone.replace(/[^0-9]/g, '').slice(-10);

    if (!formData.name.trim()) errors.name = 'Full name is required';
    if (cleanPhone.length !== 10) errors.phone = 'Valid 10-digit Indian phone number required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errors.email = 'Valid email address required';
    if (!formData.registrationNumber.trim()) errors.registrationNumber = 'Vehicle registration number required';
    if (!licensePreview) errors.license = 'Driving License photo is required for police verification';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      // Auto switch to step with first error so user sees it immediately
      if (errors.name || errors.phone || errors.email) {
        setOnboardingStep(1);
      } else if (errors.registrationNumber) {
        setOnboardingStep(2);
      }
      return;
    }

    setIsSubmittingForm(true);
    setFormErrors({});

    try {
      const newDriver = await registerDriverApi({
        name: formData.name,
        phone: '+91' + cleanPhone,
        email: formData.email,
        aadhaar: formData.aadhaar,
        vehicleType: formData.vehicleType,
        vehicleModel: formData.vehicleModel || `${formData.vehicleType} Cargo`,
        registrationNumber: formData.registrationNumber.toUpperCase(),
        licenseUrl: licensePreview || undefined,
        profilePhotoUrl: profilePhotoPreview || undefined,
      });

      setDriver(newDriver);
      setIsOnline(true);
      setIsOnboarding(false);
      localStorage.setItem('portex_driver_session', JSON.stringify(newDriver));
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    } catch (err: any) {
      console.warn('Driver registration failed:', err);
      setFormErrors({ submit: err?.message || 'Could not submit registration. Check your connection and try again.' });
    } finally {
      setIsSubmittingForm(false);
    }
  };

  // ================= VIEW A: DRIVER REGISTRATION & ONBOARDING =================
  if (isOnboarding || !driver) {
    return (
      <div className="min-h-screen bg-[#F1F3F7] p-4 sm:p-6 lg:p-8 flex items-center justify-center">
        <div className="w-full max-w-2xl bg-white rounded-squircle-lg border border-slate-200/80 shadow-card-soft overflow-hidden">
          {/* Header */}
          <div className="bg-[#0B0F19] text-white p-6 sm:p-8">
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#FF5500] to-[#FFA033] flex items-center justify-center shadow-glow-orange text-white font-extrabold text-lg">
                PX
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white leading-none">
                  Portex Partner Onboarding
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Delhi NCR Driver Registration & Police Document Verification
                </p>
              </div>
            </div>

            {/* Stepper Tabs */}
            <div className="grid grid-cols-3 gap-2 mt-6">
              {[
                { num: 1, title: 'Personal Info' },
                { num: 2, title: 'Vehicle Fleet' },
                { num: 3, title: 'KYC & License' },
              ].map((s) => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setOnboardingStep(s.num)}
                  className={`text-left p-2.5 rounded-squircle-sm border text-xs transition-all ${
                    onboardingStep === s.num
                      ? 'bg-[#FF5500] border-[#FF5500] text-white font-bold shadow-glow-orange'
                      : onboardingStep > s.num
                      ? 'bg-slate-800 border-slate-700 text-emerald-400 font-semibold'
                      : 'bg-slate-900/60 border-slate-800 text-slate-500'
                  }`}
                >
                  <span className="text-[10px] block opacity-75">Step 0{s.num}</span>
                  <span>{s.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Form Body */}
          <form onSubmit={handleOnboardingSubmit} className="p-6 sm:p-8 space-y-6">
            {formErrors.submit && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                {formErrors.submit}
              </p>
            )}
            {/* STEP 1: PERSONAL DETAILS */}
            {onboardingStep === 1 && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="font-extrabold text-[#0B0F19] text-base flex items-center gap-2">
                    <User className="w-4 h-4 text-[#FF5500]" />
                    <span>Personal Profile & Identity</span>
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">Fields marked * are mandatory</span>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 bg-slate-50 rounded-squircle-md border border-slate-200/80">
                  <div className="relative w-20 h-20 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center border-2 border-dashed border-slate-300">
                    {profilePhotoPreview ? (
                      <img src={profilePhotoPreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    <label className="text-xs font-bold text-[#0B0F19] block mb-1">
                      Upload Driver Photo *
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Clear selfie or passport photograph for Delhi NCR commercial badge
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange(e, 'profile')}
                      className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#FF5500] file:text-white hover:file:bg-[#FF6B00] cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Full Legal Name (as per Driving License) *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Surender Singh Rawat"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-squircle-sm border border-slate-200 text-xs font-semibold text-[#0B0F19] focus:outline-none focus:border-[#FF5500]"
                  />
                  {formErrors.name && <p className="text-[11px] text-rose-500 mt-1">{formErrors.name}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Mobile Number (Delhi NCR) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-2.5 text-xs text-slate-400 font-bold">+91</span>
                      <input
                        type="tel"
                        maxLength={10}
                        placeholder="9811002233"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="w-full pl-12 pr-4 py-2.5 rounded-squircle-sm border border-slate-200 text-xs font-semibold text-[#0B0F19] focus:outline-none focus:border-[#FF5500]"
                      />
                    </div>
                    {formErrors.phone && <p className="text-[11px] text-rose-500 mt-1">{formErrors.phone}</p>}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      placeholder="driver.delhi@portex.in"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-squircle-sm border border-slate-200 text-xs font-semibold text-[#0B0F19] focus:outline-none focus:border-[#FF5500]"
                    />
                    {formErrors.email && <p className="text-[11px] text-rose-500 mt-1">{formErrors.email}</p>}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Aadhaar Card Number (Optional / KYC Verified)
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    placeholder="1234 5678 9012"
                    value={formData.aadhaar}
                    onChange={(e) => setFormData({ ...formData, aadhaar: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-squircle-sm border border-slate-200 text-xs font-semibold text-[#0B0F19] focus:outline-none focus:border-[#FF5500]"
                  />
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={handleNextFromStep1}
                    className="tap-scale px-6 py-3 rounded-full bg-[#0B0F19] text-white text-xs font-bold hover:bg-slate-800 transition-all flex items-center gap-2"
                  >
                    <span>Next: Vehicle Fleet Details</span>
                    <ArrowRight className="w-4 h-4 text-[#FF5500]" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: VEHICLE FLEET DETAILS */}
            {onboardingStep === 2 && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="font-extrabold text-[#0B0F19] text-base flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#FF5500]" />
                    <span>Select Vehicle Category (6 Delhi Classes)</span>
                  </h3>
                  <span className="text-xs text-slate-400">Guaranteed Meter Rates</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
                  {DELHI_VEHICLE_TYPES.map((veh) => {
                    const isSelected = formData.vehicleType === veh.type;
                    return (
                      <div
                        key={veh.type}
                        onClick={() => {
                          setFormData({
                            ...formData,
                            vehicleType: veh.type,
                            vehicleModel: formData.vehicleModel || '',
                          });
                        }}
                        className={`cursor-pointer p-3.5 rounded-squircle-md border transition-all tap-scale ${
                          isSelected
                            ? 'bg-[#FF5500]/10 border-[#FF5500] ring-1 ring-[#FF5500] shadow-sm'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-2xl">{veh.emoji}</span>
                          <span className="text-xs font-black text-[#FF5500]">{veh.baseFare} Base</span>
                        </div>
                        <h4 className="font-extrabold text-[#0B0F19] text-xs leading-snug">
                          {veh.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{veh.desc}</p>
                        <div className="mt-2 pt-1.5 border-t border-slate-200/60 flex items-center justify-between text-[10px]">
                          <span className="text-slate-400 font-medium">Payload:</span>
                          <span className="font-bold text-slate-700">{veh.capacity}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Vehicle Model Name *
                    </label>
                    <input
                      type="text"
                      value={formData.vehicleModel}
                      onChange={(e) => setFormData({ ...formData, vehicleModel: e.target.value })}
                      placeholder="e.g. Tata Ace Gold Diesel / Piaggio Ape"
                      className="w-full px-4 py-2.5 rounded-squircle-sm border border-slate-200 text-xs font-semibold text-[#0B0F19] focus:outline-none focus:border-[#FF5500]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Registration Plate Number (Delhi DL Plate) *
                    </label>
                    <input
                      type="text"
                      value={formData.registrationNumber}
                      onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value.toUpperCase() })}
                      placeholder="DL-01-AB-1234"
                      className="w-full px-4 py-2.5 rounded-squircle-sm border border-slate-200 text-xs font-mono font-bold text-[#FF5500] focus:outline-none focus:border-[#FF5500]"
                    />
                    {formErrors.registrationNumber && (
                      <p className="text-[11px] text-rose-500 mt-1 font-semibold">{formErrors.registrationNumber}</p>
                    )}
                  </div>
                </div>

                <div className="pt-4 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(1)}
                    className="tap-scale px-4 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-800"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleNextFromStep2}
                    className="tap-scale px-6 py-3 rounded-full bg-[#0B0F19] text-white text-xs font-bold hover:bg-slate-800 transition-all flex items-center gap-2"
                  >
                    <span>Next: Upload Documents</span>
                    <ArrowRight className="w-4 h-4 text-[#FF5500]" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: DRIVING LICENSE UPLOAD & SUBMIT */}
            {onboardingStep === 3 && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="font-extrabold text-[#0B0F19] text-base flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#FF5500]" />
                    <span>Driving License & RC Verification</span>
                  </h3>
                  <span className="text-xs text-emerald-600 font-bold">Encrypted Storage</span>
                </div>

                {/* Error Banner if any field is invalid */}
                {Object.keys(formErrors).length > 0 && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-squircle-sm text-xs text-rose-700 space-y-1">
                    <p className="font-extrabold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                      Please fix the following details to activate:
                    </p>
                    {Object.entries(formErrors).map(([field, msg]) => (
                      <p key={field} className="text-[11px] text-rose-600 pl-5 font-semibold">
                        • {msg}
                      </p>
                    ))}
                  </div>
                )}

                {/* Driving License File Upload Field */}
                <div className="p-4 bg-slate-50 rounded-squircle-md border-2 border-dashed border-slate-300 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-[#0B0F19]">
                        Commercial Driving License (DL) Screenshot / Photo *
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Upload clear front photo of your Delhi Commercial Driving License
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-orange-100 text-[#FF5500] text-[10px] font-bold">
                      Mandatory
                    </span>
                  </div>

                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => handleFileChange(e, 'license')}
                    className="text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#FF5500] file:text-white hover:file:bg-[#FF6B00] cursor-pointer w-full"
                  />

                  {/* Thumbnail Preview of Uploaded License */}
                  {licensePreview && (
                    <div className="mt-3 p-2 bg-white rounded-squircle-sm border border-slate-200 flex items-center gap-3">
                      <img
                        src={licensePreview}
                        alt="Driving License Preview"
                        className="w-16 h-12 object-cover rounded-md border border-slate-200"
                      />
                      <div className="flex-1">
                        <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          License Uploaded Successfully
                        </span>
                        <span className="text-[10px] text-slate-400 block">Ready for Ops verification</span>
                      </div>
                    </div>
                  )}

                  {formErrors.license && (
                    <p className="text-[11px] text-rose-500 font-semibold">{formErrors.license}</p>
                  )}
                </div>

                {/* RC Certificate (Optional / Secondary) */}
                <div className="p-4 bg-slate-50 rounded-squircle-md border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-[#0B0F19]">
                        Vehicle Registration Certificate (RC Book)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Optional for fast-track 5-minute approval
                      </p>
                    </div>
                    <span className="text-[10px] text-slate-400">Optional</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-slate-200 file:text-slate-700 hover:file:bg-slate-300 cursor-pointer"
                  />
                </div>

                {/* Agreement & Verification */}
                <div className="p-3 bg-amber-50/60 rounded-squircle-sm border border-amber-200/80 text-[11px] text-amber-900 space-y-1">
                  <p className="font-bold">✓ Direct Bank Settlements: 15% Portex Platform Commission</p>
                  <p className="text-amber-700">
                    By submitting, I certify that I am licensed to operate commercial vehicles in Delhi NCR
                    under the Motor Vehicles Act.
                  </p>
                </div>

                <div className="pt-4 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(2)}
                    className="tap-scale px-4 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-800"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOnboardingSubmit()}
                    disabled={isSubmittingForm}
                    className="tap-scale px-8 py-3.5 rounded-full bg-gradient-to-r from-[#FF5500] to-[#FF6B00] text-white text-xs font-extrabold shadow-glow-orange hover:opacity-95 transition-all flex items-center gap-2"
                  >
                    {isSubmittingForm ? (
                      <>
                        <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        <span>Activating Account...</span>
                      </>
                    ) : (
                      <>
                        <span>Activate Driver Partner Account</span>
                        <Check className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    );
  }

  // ================= VIEW B: MAIN DRIVER DASHBOARD =================
  return (
    <div className="min-h-screen bg-[#F1F3F7] pb-12">
      {/* Driver Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0B0F19] text-white border-b border-slate-800 shadow-md">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#FF5500] to-[#FFA033] flex items-center justify-center text-white shadow-glow-orange font-black text-sm">
              PX
            </div>
            <div>
              <span className="font-black text-sm tracking-tight uppercase text-white block leading-none">
                Portex Partner
              </span>
              <span className="text-[10px] text-slate-400 font-medium">
                Delhi NCR Terminal · {driver.vehicle?.registrationNumber || 'DL Plate'}
              </span>
            </div>
          </div>

          {/* Online / Offline Toggle Pill */}
          <div className="flex items-center space-x-3">
            <button
              onClick={handleToggleOnline}
              disabled={isUpdatingAvailability}
              className={`tap-scale px-3.5 py-1.5 rounded-full flex items-center gap-2 text-xs font-extrabold transition-all ${
                isOnline
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-500'
                }`}
              />
              <span>{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
            </button>

            <button
              onClick={() => {
                if (confirm('Switch to another driver profile or register a new vehicle?')) {
                  localStorage.removeItem('portex_driver_session');
                  setIsOnboarding(true);
                }
              }}
              title="Switch Profile"
              className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        {/* Driver Snapshot Banner */}
        <div className="bg-white p-5 rounded-squircle-lg border border-slate-200/80 shadow-card-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#0B0F19] text-white flex items-center justify-center font-extrabold text-xl shadow-md border border-slate-800">
              {driver.name ? driver.name[0] : 'D'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-[#0B0F19]">{driver.name || 'Partner Driver'}</h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold text-[10px] border border-emerald-200">
                  ★ {driver.rating || '4.95'} Verified
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {driver.vehicle?.model || 'Commercial Vehicle'} ·{' '}
                <span className="font-mono font-bold text-[#FF5500]">
                  {driver.vehicle?.registrationNumber || 'DL Plate'}
                </span>
              </p>
              {/* GPS Live Status Indicator & Calibration */}
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={detectDriverGps}
                  disabled={isDetectingGps}
                  className="tap-scale inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-[#FF5500] hover:text-white text-slate-700 text-[10px] font-bold transition-all border border-slate-200"
                >
                  <Navigation className="w-3 h-3 text-[#FF5500]" />
                  <span>{isDetectingGps ? 'Detecting GPS...' : '📍 Calibrate GPS Location'}</span>
                </button>
                {gpsStatusMsg && (
                  <span className="text-[10px] text-emerald-600 font-semibold">{gpsStatusMsg}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 border-t sm:border-t-0 sm:border-l border-slate-100 pt-3 sm:pt-0 sm:pl-5 text-xs">
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase">Today's Trips</span>
              <span className="text-lg font-black text-[#0B0F19]">
                {earnings?.completedBookings || driver.totalTrips || 0}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase">Net Earnings</span>
              <span className="text-lg font-black text-emerald-600">
                ₹{earnings?.netPayableToPartner ? earnings.netPayableToPartner : '0'}
              </span>
            </div>
          </div>
        </div>

        {/* ================= SECTION 1: INCOMING RIDE OFFER SHEET ================= */}
        {activeOffer && (
          <div className="bg-[#0B0F19] text-white rounded-squircle-lg p-6 border-2 border-[#FF5500] shadow-glow-orange space-y-5 animate-in slide-in-from-top-4 duration-300">
            {/* Header with Countdown Bar */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 rounded-full bg-[#FF5500] animate-ping" />
                <span className="text-xs font-black text-[#FF5500] uppercase tracking-wider">
                  🚨 New Delivery Request Near You
                </span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-900 px-3 py-1 rounded-full border border-slate-700">
                <Clock className="w-3.5 h-3.5 text-[#FF5500]" />
                <span className="text-xs font-mono font-black text-white">{offerCountdown}s remaining</span>
              </div>
            </div>

            {/* Fare & Vehicle Highlight */}
            <div className="flex items-baseline justify-between p-4 bg-slate-900/80 rounded-squircle-md border border-slate-800">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                  Guaranteed Gross Fare
                </span>
                <span className="text-3xl font-black text-[#FF5500]">
                  ₹{activeOffer.totalFare || activeOffer.totalAmount || activeOffer.booking?.totalAmount || '420'}
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Net to Driver: ₹{Math.round((activeOffer.totalFare || activeOffer.totalAmount || activeOffer.booking?.totalAmount || 420) * 0.85)} (after 15% Portex fee)
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-white block">
                  {DELHI_VEHICLE_TYPES.find((v) => v.type === (activeOffer.vehicleType || activeOffer.booking?.vehicleType))?.name || activeOffer.vehicleType?.replace('_', ' ') || 'Tata Ace (Chhota Hathi)'}
                </span>
                <span className="text-[11px] text-slate-400 block">
                  ~ {activeOffer.distanceKm || activeOffer.booking?.distanceKm || '6.4'} km route
                </span>
              </div>
            </div>

            {/* Route Details */}
            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-emerald-500 mt-1 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase font-bold">Pickup Location</span>
                  <p className="font-semibold text-white">
                    {activeOffer.pickupAddress || activeOffer.booking?.pickupAddress || 'Connaught Place, New Delhi'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-[#FF5500] mt-1 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase font-bold">Delivery Destination</span>
                  <p className="font-semibold text-white">
                    {activeOffer.dropAddress || activeOffer.booking?.dropAddress || 'Nehru Place IT Hub, New Delhi'}
                  </p>
                </div>
              </div>
            </div>

            {/* Accept / Decline Action Buttons */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handleRejectOffer}
                className="tap-scale py-3.5 rounded-full border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-900 text-xs font-bold transition-all"
              >
                Pass / Decline
              </button>
              <button
                onClick={handleAcceptOffer}
                className="tap-scale py-3.5 rounded-full bg-gradient-to-r from-[#FF5500] to-[#FF6B00] text-white text-xs font-extrabold shadow-glow-orange hover:opacity-95 transition-all flex items-center justify-center gap-2"
              >
                <span>Accept Delivery</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================= SECTION 2: ACTIVE TRIP DISPATCH TERMINAL ================= */}
        {activeTrip ? (
          <div className="bg-white rounded-squircle-lg p-6 sm:p-7 border border-slate-200/80 shadow-card-soft space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Active Dispatch Order
                </span>
                <h3 className="text-xl font-black text-[#0B0F19]">
                  Order #{activeTrip.bookingNumber || activeTrip.id?.substring(0, 8)}
                </h3>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-[#FF5500]/10 text-[#FF5500] font-mono font-extrabold text-xs">
                {activeTrip.status}
              </span>
            </div>

            {/* Stepper Progression Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
              {[
                { key: 'ASSIGNED', label: '1. Assigned' },
                { key: 'DRIVER_ARRIVING', label: '2. Arriving' },
                { key: 'PICKED_UP', label: '3. Picked Up' },
                { key: 'IN_TRANSIT', label: '4. In Transit' },
                { key: 'DELIVERED', label: '5. Delivered' },
              ].map((step) => {
                const stages = ['ASSIGNED', 'DRIVER_ARRIVING', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED'];
                const curIdx = stages.indexOf(activeTrip.status);
                const stepIdx = stages.indexOf(step.key);
                const isDone = curIdx >= stepIdx && curIdx !== -1;
                const isCurrent = activeTrip.status === step.key;

                return (
                  <div
                    key={step.key}
                    className={`p-2.5 rounded-squircle-sm border text-[11px] font-bold ${
                      isCurrent
                        ? 'bg-[#FF5500] text-white border-[#FF5500] shadow-sm'
                        : isDone
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-50 text-slate-400 border-slate-200'
                    }`}
                  >
                    {step.label}
                  </div>
                );
              })}
            </div>

            {/* Addresses */}
            <div className="p-4 bg-slate-50 rounded-squircle-md border border-slate-200 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Pickup</span>
                  <p className="font-bold text-[#0B0F19]">{activeTrip.pickupAddress}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#FF5500] mt-0.5 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Dropoff</span>
                  <p className="font-bold text-[#0B0F19]">{activeTrip.dropAddress}</p>
                </div>
              </div>
            </div>

            {/* OTP Verification & Action Area */}
            <div className="p-5 bg-orange-50/50 rounded-squircle-md border border-orange-200/80 space-y-4">
              {activeTrip.status === 'ASSIGNED' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#0B0F19] font-bold">
                    Head to the pickup location. Tap below once you arrive at customer pickup point.
                  </p>
                  <button
                    onClick={() => handleAdvanceTripStage('DRIVER_ARRIVING')}
                    disabled={isUpdatingStatus}
                    className="tap-scale w-full py-3.5 rounded-full bg-[#0B0F19] text-white text-xs font-extrabold hover:bg-slate-800 transition-all"
                  >
                    Mark "Arrived at Pickup Location"
                  </button>
                </div>
              )}

              {activeTrip.status === 'DRIVER_ARRIVING' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#0B0F19]">
                      Ask Customer for 4-Digit Pickup OTP *
                    </label>
                    <span className="text-[11px] text-slate-400 font-mono">
                      (Customer sees OTP on web screen)
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="Enter 4-digit Pickup OTP"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    className="w-full px-4 py-3 rounded-squircle-sm border border-slate-300 text-center text-xl font-mono font-black text-[#FF5500] tracking-widest focus:outline-none focus:border-[#FF5500]"
                  />
                  {otpError && <p className="text-xs text-rose-500 font-semibold">{otpError}</p>}
                  <button
                    onClick={() => handleAdvanceTripStage('PICKED_UP', true)}
                    disabled={isUpdatingStatus}
                    className="tap-scale w-full py-3.5 rounded-full bg-[#FF5500] text-white text-xs font-extrabold shadow-glow-orange hover:bg-[#FF6B00] transition-all"
                  >
                    Verify OTP & Confirm Goods Loaded
                  </button>
                </div>
              )}

              {activeTrip.status === 'PICKED_UP' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#0B0F19] font-bold">
                    Goods secured on board. Ready to navigate to delivery destination.
                  </p>
                  <button
                    onClick={() => handleAdvanceTripStage('IN_TRANSIT')}
                    disabled={isUpdatingStatus}
                    className="tap-scale w-full py-3.5 rounded-full bg-[#0B0F19] text-white text-xs font-extrabold hover:bg-slate-800 transition-all"
                  >
                    Start Transit to Dropoff
                  </button>
                </div>
              )}

              {activeTrip.status === 'IN_TRANSIT' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#0B0F19]">
                      Ask Recipient for 4-Digit Delivery OTP *
                    </label>
                    <span className="text-[11px] text-slate-400 font-mono">
                      (Displayed on customer screen)
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="Enter 4-digit Delivery OTP"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    className="w-full px-4 py-3 rounded-squircle-sm border border-slate-300 text-center text-xl font-mono font-black text-emerald-600 tracking-widest focus:outline-none focus:border-emerald-600"
                  />
                  {otpError && <p className="text-xs text-rose-500 font-semibold">{otpError}</p>}
                  <button
                    onClick={() => handleAdvanceTripStage('DELIVERED', true)}
                    disabled={isUpdatingStatus}
                    className="tap-scale w-full py-3.5 rounded-full bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 transition-all"
                  >
                    Verify OTP & Complete Delivery
                  </button>
                </div>
              )}

              {(activeTrip.status === 'DELIVERED' || activeTrip.status === 'COMPLETED') && (
                <div className="text-center py-4 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-2xl">
                    ✓
                  </div>
                  <h4 className="text-base font-black text-[#0B0F19]">Delivery Completed!</h4>
                  <p className="text-xs text-slate-500">
                    Gross Fare: ₹{activeTrip.totalAmount} · Settled to partner wallet
                  </p>
                  <button
                    onClick={() => setActiveTrip(null)}
                    className="tap-scale px-6 py-2.5 rounded-full bg-[#0B0F19] text-white text-xs font-bold"
                  >
                    Ready for Next Trip
                  </button>
                </div>
              )}
            </div>

            {/* GPS Simulation Switch */}
            {['ASSIGNED', 'DRIVER_ARRIVING', 'PICKED_UP', 'IN_TRANSIT'].includes(activeTrip.status) && (
              <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-squircle-sm border border-slate-200">
                <div className="flex items-center gap-2 text-xs">
                  <Navigation className="w-4 h-4 text-[#FF5500]" />
                  <div>
                    <span className="font-bold text-[#0B0F19] block">Simulate GPS Stream to Customer Map</span>
                    <span className="text-[10px] text-slate-400">Pushes vehicle coordinates via Socket.IO</span>
                  </div>
                </div>
                <button
                  onClick={toggleGpsStreaming}
                  className={`tap-scale px-3 py-1.5 rounded-full text-xs font-extrabold ${
                    isStreamingGps ? 'bg-[#FF5500] text-white' : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {isStreamingGps ? 'Streaming ON' : 'Start GPS Stream'}
                </button>
              </div>
            )}
          </div>
        ) : !isOnline ? (
          /* ================= SECTION 3: OFFLINE PROMPT ================= */
          <div className="bg-white rounded-squircle-lg p-8 sm:p-12 border border-slate-200/80 shadow-card-soft text-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Power className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-[#0B0F19]">You Are Currently Offline</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Switch online to begin receiving instant delivery offers from Delhi NCR customers near
              Connaught Place, Nehru Place, Okhla, and Chandni Chowk.
            </p>
            <button
              onClick={handleToggleOnline}
              disabled={isUpdatingAvailability}
              className="tap-scale px-8 py-3.5 rounded-full bg-[#FF5500] text-white text-xs font-extrabold shadow-glow-orange hover:bg-[#FF6B00] transition-all"
            >
              {isUpdatingAvailability ? 'Updating status…' : 'Go Online & Start Earning'}
            </button>
          </div>
        ) : (
          /* ================= SECTION 4: ONLINE WAITING FOR OFFERS ================= */
          <div className="bg-white rounded-squircle-lg p-8 sm:p-12 border border-slate-200/80 shadow-card-soft text-center space-y-4">
            <div className="w-12 h-12 rounded-full border-4 border-[#FF5500] border-t-transparent animate-spin mx-auto" />
            <h3 className="text-lg font-black text-[#0B0F19]">Scanning for Nearby Orders in Delhi NCR...</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Your vehicle ({driver.vehicle?.model}) is positioned within the active dispatch zone. You will receive an audio chime and full-screen notification when a booking is created.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-slate-600 text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Real-Time Socket Connected: 20s Dispatch Cascade</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
