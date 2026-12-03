'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import Icon from './components/Icon.jsx';
import RouteMap from './components/RouteMap.jsx';
import Modal from './components/Modal.jsx';
import OrdersModal from './components/OrdersModal.jsx';
import AccountModal from './components/AccountModal.jsx';
import BlogsModal from './components/BlogsModal.jsx';
import { getInitialVehicle, getVehicles, serviceCategories } from './data/fleet.js';
import { buildBookingSummary, getLocalDateValue } from './lib/booking.js';
import { detectCurrentLocation, geocodeAddress, searchAddresses } from './lib/geocode.js';
import { loadSavedAccount, saveAccountDetails } from './lib/account.js';
import { ALL_VEHICLES, calculateHaversineDistance, calculatePorterFare } from '../lib/pricing';

const DEFAULT_PICKUP = {
  name: 'Connaught Place',
  shortName: 'Connaught Place, New Delhi',
  address: 'Connaught Place, New Delhi',
  lat: 28.6304,
  lng: 77.2177,
  geocoded: true,
};

const DEFAULT_DROP = {
  name: 'Nehru Place',
  shortName: 'Nehru Place, New Delhi',
  address: 'Nehru Place, New Delhi',
  lat: 28.5491,
  lng: 77.2518,
  geocoded: true,
};

const EMPTY_STOP = {
  name: '',
  shortName: '',
  address: '',
  lat: 28.5921,
  lng: 77.229,
  geocoded: false,
};

const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  '869561671973-olrjtak4r3ree7en5atk0ame0nhvotm0.apps.googleusercontent.com';
const ACCOUNT_KEY = 'portex.account.v1';
const USER_KEY = 'portex_user';
const ORDERS_KEY = 'portex_orders';

function getApiBase() {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '');
  const isNative = Capacitor.isNativePlatform();
  if (!isNative && typeof window !== 'undefined') {
    const isRemoteBrowser =
      window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
    const pointsToLoopback = configured && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configured);
    // In a browser on a phone/remote device, always proxy through same-origin /api/v1
    if (isRemoteBrowser && pointsToLoopback) return '/api/v1';
  }
  if (configured) return configured;
  return isNative ? null : '/api/v1';
}

function readAccount() {
  try {
    return loadSavedAccount(typeof window === 'undefined' ? null : window.localStorage);
  } catch {
    return null;
  }
}

function readUser() {
  if (typeof window === 'undefined') return null;
  try {
    const user = JSON.parse(window.localStorage.getItem(USER_KEY) || 'null');
    if (user?.isSignedIn && user.name && user.email) {
      return { ...user, isGoogleVerified: Boolean(user.isGoogleVerified) };
    }
  } catch {
    try {
      window.localStorage.removeItem(USER_KEY);
    } catch {
      /* Storage may be unavailable. */
    }
  }
  return null;
}

function readCachedOrders(email) {
  if (!email || typeof window === 'undefined') return [];
  try {
    const orders = JSON.parse(window.localStorage.getItem(ORDERS_KEY) || '[]');
    return Array.isArray(orders)
      ? orders.filter((order) => String(order.customerEmail || '').toLowerCase() === email.toLowerCase())
      : [];
  } catch {
    return [];
  }
}

function BrandMark() {
  return (
    <div className="brand-mark" aria-label="Portex">
      <span className="brand-mark__symbol" aria-hidden="true">
        <Icon name="route" size={21} strokeWidth={2.2} />
      </span>
      <span className="brand-mark__word">
        portex<span>.</span>
      </span>
    </div>
  );
}

function ServiceTabs({ activeCategory, onChange }) {
  return (
    <div className="service-tabs" role="tablist" aria-label="Choose a Portex service">
      {serviceCategories.map((category) => (
        <button
          key={category.id}
          className={`service-tab ${activeCategory === category.id ? 'service-tab--active' : ''}`}
          role="tab"
          aria-selected={activeCategory === category.id}
          onClick={() => onChange(category.id)}
          type="button"
        >
          <span className="service-tab__icon">
            <Icon name={category.icon} size={20} />
          </span>
          <span className="service-tab__copy">
            <strong>{category.label}</strong>
            <small>{category.shortLabel}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

function LocationField({
  label,
  value,
  marker,
  placeholder,
  onChange,
  onBlur,
  onFocus,
  onDetect,
  suggestions = [],
  showSuggestions = false,
  onSelectSuggestion,
  error,
  loading,
  detectLabel = 'Detect',
}) {
  return (
    <div className="location-field-wrap">
      <div className="location-field">
        <span className={`location-field__marker location-field__marker--${marker}`} />
        <label className="location-field__content">
          <span className="location-field__label">{label}</span>
          <input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={onBlur}
            onFocus={onFocus}
            placeholder={placeholder}
            aria-label={label}
            aria-invalid={Boolean(error)}
          />
          {error ? <small className="account-field__error">{error}</small> : null}
        </label>
        <button
          type="button"
          className="location-field__gps"
          onClick={onDetect}
          disabled={loading}
          title={`Auto-detect current location for ${label.toLowerCase()}`}
          aria-label={`Auto-detect current location for ${label.toLowerCase()}`}
        >
          <Icon name="location" size={13} />
          <span>{loading ? 'LOCATING' : detectLabel}</span>
        </button>
      </div>
      {showSuggestions && suggestions.length > 0 ? (
        <div className="location-autocomplete" role="listbox" aria-label={`${label} suggestions`}>
          {suggestions.map((item) => (
            <button
              key={`${item.lng},${item.lat},${item.address}`}
              type="button"
              className="location-autocomplete__item"
              onMouseDown={(event) => {
                event.preventDefault();
                onSelectSuggestion(item);
              }}
            >
              <Icon name="pin" size={14} />
              <div>
                <strong>{item.name || item.shortName}</strong>
                <span>{item.address}</span>
              </div>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ScheduleControls({ scheduled, onScheduledChange, date, time, onDateChange, onTimeChange }) {
  const today = getLocalDateValue();
  return (
    <div className="schedule-section">
      <div className="schedule-section__top">
        <div>
          <span className="eyebrow">PICKUP TIME</span>
          <strong>{scheduled ? 'Schedule your pickup' : 'Ready when you are'}</strong>
        </div>
        <div className="schedule-switch" role="group" aria-label="Pickup timing">
          <button type="button" onClick={() => onScheduledChange(false)} className={!scheduled ? 'is-active' : ''}>
            <Icon name="clock" size={14} /> Now
          </button>
          <button type="button" onClick={() => onScheduledChange(true)} className={scheduled ? 'is-active' : ''}>
            <Icon name="calendar" size={14} /> Schedule
          </button>
        </div>
      </div>
      {scheduled ? (
        <div className="schedule-inputs">
          <label>
            <span>Date</span>
            <input type="date" min={today} value={date} onChange={(event) => onDateChange(event.target.value)} />
          </label>
          <label>
            <span>Pickup time</span>
            <input type="time" value={time} onChange={(event) => onTimeChange(event.target.value)} />
          </label>
        </div>
      ) : (
        <p className="schedule-note">
          <span className="live-dot" /> Book now and connect with the nearest available driver.
        </p>
      )}
    </div>
  );
}

function BookingCard({
  category,
  pickup,
  drop,
  stop,
  stopEnabled,
  onPickupChange,
  onDropChange,
  onStopChange,
  onPickupBlur,
  onDropBlur,
  onStopBlur,
  onPickupFocus,
  onDropFocus,
  onStopFocus,
  onToggleStop,
  onSwap,
  onDetectLocation,
  suggestionsByTarget,
  focusedField,
  onSelectSuggestion,
  scheduled,
  onScheduledChange,
  date,
  time,
  onDateChange,
  onTimeChange,
  activeTarget,
  setActiveTarget,
  addressErrors,
  geocoding,
  cargoDescription,
  onCargoDescriptionChange,
}) {
  const isIntercity = category.id === 'outstation-logistics' || category.id === 'outstation';
  const isLogistics = category.id.includes('logistics');
  const pickupLabel = isLogistics ? 'PICKUP ADDRESS' : 'PICKUP';
  const dropLabel = isLogistics ? 'DELIVERY ADDRESS' : 'DROP';

  return (
    <section className="booking-card surface-card" aria-label="Booking details">
      <div className="booking-card__heading">
        <div>
          <p className="eyebrow">YOUR ROUTE</p>
          <h2>{isIntercity ? 'Where is your route headed?' : isLogistics ? 'Where should we collect?' : 'Where are you headed?'}</h2>
          <p>
            {isLogistics
              ? 'Enter addresses, search suggestions, or auto-detect via GPS.'
              : 'Add your pickup and destination to get started.'}
          </p>
        </div>
        <span className="booking-card__route-icon">
          <Icon name="route" size={19} />
        </span>
      </div>

      <div className="location-stack">
        <LocationField
          label={pickupLabel}
          value={pickup.address}
          onChange={onPickupChange}
          onBlur={onPickupBlur}
          onFocus={() => {
            setActiveTarget('pickup');
            onPickupFocus();
          }}
          onDetect={() => onDetectLocation('pickup')}
          suggestions={suggestionsByTarget.pickup}
          showSuggestions={focusedField === 'pickup'}
          onSelectSuggestion={(item) => onSelectSuggestion('pickup', item)}
          marker="pickup"
          placeholder="Search pickup location"
          error={addressErrors.pickup}
          loading={geocoding.pickup}
          detectLabel="Detect"
        />

        <button className="swap-button" type="button" aria-label="Swap pickup and drop" onClick={onSwap}>
          <Icon name="swap" size={17} />
        </button>
        <div className="location-stack__connector" />

        <LocationField
          label={dropLabel}
          value={drop.address}
          onChange={onDropChange}
          onBlur={onDropBlur}
          onFocus={() => {
            setActiveTarget('drop');
            onDropFocus();
          }}
          onDetect={() => onDetectLocation('drop')}
          suggestions={suggestionsByTarget.drop}
          showSuggestions={focusedField === 'drop'}
          onSelectSuggestion={(item) => onSelectSuggestion('drop', item)}
          marker="drop"
          placeholder="Search delivery location"
          error={addressErrors.drop}
          loading={geocoding.drop}
          detectLabel="Detect"
        />

        {stopEnabled ? (
          <LocationField
            label="ADDITIONAL STOP"
            value={stop.address}
            onChange={onStopChange}
            onBlur={onStopBlur}
            onFocus={() => {
              setActiveTarget('stop');
              onStopFocus();
            }}
            onDetect={() => onDetectLocation('stop')}
            suggestions={suggestionsByTarget.stop}
            showSuggestions={focusedField === 'stop'}
            onSelectSuggestion={(item) => onSelectSuggestion('stop', item)}
            marker="stop"
            placeholder="Add a stop along the way"
            error={addressErrors.stop}
            loading={geocoding.stop}
            detectLabel="Detect"
          />
        ) : null}
      </div>

      <div className="booking-card__actions">
        <button className="text-action" type="button" onClick={onToggleStop}>
          <Icon name="plus" size={15} /> {stopEnabled ? 'Remove stop' : 'Add stop'}
        </button>
        <button
          type="button"
          className="text-action"
          onClick={() => onDetectLocation(activeTarget === 'drop' ? 'drop' : 'pickup')}
        >
          <Icon name="location" size={14} /> Auto-detect {activeTarget === 'drop' ? 'delivery' : 'pickup'}
        </button>
      </div>

      {isLogistics ? (
        <label className="cargo-description">
          <span>
            Shipment details <small>(optional)</small>
          </span>
          <textarea
            value={cargoDescription}
            onChange={(event) => onCargoDescriptionChange(event.target.value)}
            maxLength={280}
            placeholder="Describe the goods and any loading notes"
            rows={2}
          />
        </label>
      ) : null}

      <ScheduleControls
        scheduled={scheduled}
        onScheduledChange={onScheduledChange}
        date={date}
        time={time}
        onDateChange={onDateChange}
        onTimeChange={onTimeChange}
      />
    </section>
  );
}

function VehicleCard({ vehicle, selected, fare, onSelect }) {
  return (
    <button
      type="button"
      className={`vehicle-card vehicle-card--${vehicle.accent} ${selected ? 'vehicle-card--selected' : ''}`}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <span className="vehicle-card__top">
        <span className="vehicle-card__emoji" aria-hidden="true">
          {vehicle.emoji}
        </span>
        <span className={`vehicle-card__radio ${selected ? 'is-checked' : ''}`}>
          {selected ? <Icon name="check" size={11} strokeWidth={2.8} /> : null}
        </span>
      </span>
      <span className="vehicle-card__name">{vehicle.name}</span>
      <span className="vehicle-card__subtitle">{vehicle.subtitle}</span>
      <span className="vehicle-card__meta">
        <span>{vehicle.capacity}</span>
        <span>Route estimate</span>
      </span>
      <span className="vehicle-card__footer">
        <span>From ₹{fare}</span>
        <Icon name="arrow" size={16} />
      </span>
    </button>
  );
}

function FleetSection({ category, vehicles, selectedVehicle, fareByType, onSelectVehicle }) {
  return (
    <section className="fleet-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">PORTEX FLEET</p>
          <h2>Choose your vehicle</h2>
          <p>{category.description}</p>
        </div>
        <span className="section-heading__count">{vehicles.length} OPTIONS</span>
      </div>
      <div className={`vehicle-grid vehicle-grid--${vehicles.length}`}>
        {vehicles.map((vehicle) => (
          <VehicleCard
            key={vehicle.id}
            vehicle={vehicle}
            selected={selectedVehicle?.id === vehicle.id}
            fare={fareByType[vehicle.type]}
            onSelect={() => onSelectVehicle(vehicle)}
          />
        ))}
      </div>
    </section>
  );
}

function DispatchCard() {
  return (
    <section className="dispatch-card surface-card">
      <div className="dispatch-card__icon">
        <Icon name="route" size={19} />
      </div>
      <div className="dispatch-card__content">
        <strong>Delhi NCR dispatch network</strong>
        <span>
          Indicative dispatch <b>~ 8 min</b>
        </span>
      </div>
      <div className="dispatch-bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
    </section>
  );
}

function OfferCard({ promoApplied, onTogglePromo }) {
  return (
    <section className="offer-card">
      <div className="offer-card__glow" />
      <div className="offer-card__content">
        <span className="offer-card__tag">A LITTLE EXTRA, ON US</span>
        <p className="offer-card__kicker">YOUR FIRST PORTEX RUN</p>
        <h2>
          Move more.
          <br />
          <span>Spend less.</span>
        </h2>
        <p>Get 20% off your next ride or delivery booking.</p>
        <div className="offer-card__bottom">
          <button type="button" className="offer-code" onClick={onTogglePromo} style={{ background: promoApplied ? 'rgba(255,255,255,0.22)' : 'transparent' }}>
            {promoApplied ? 'PORTEX20 APPLIED ✓' : 'APPLY PORTEX20'}
          </button>
          <span className="offer-card__fineprint">New customers · T&amp;C apply</span>
        </div>
      </div>
      <div className="offer-art" aria-hidden="true">
        <span className="offer-art__ring offer-art__ring--one" />
        <span className="offer-art__ring offer-art__ring--two" />
        <span className="offer-art__box">▧</span>
        <span className="offer-art__spark offer-art__spark--one">✦</span>
        <span className="offer-art__spark offer-art__spark--two">✧</span>
      </div>
    </section>
  );
}

function MoreServices({ onSchedule, onBusiness }) {
  const items = [
    { label: 'Packers & movers', detail: 'Make moving easier', icon: 'box', action: onBusiness },
    { label: 'Express courier', detail: 'Send it in a hurry', icon: 'mail', action: onBusiness },
    { label: 'Schedule later', detail: 'Book ahead of time', icon: 'calendar', action: onSchedule },
    { label: 'Portex business', detail: 'For growing teams', icon: 'receipt', action: onBusiness },
  ];
  return (
    <section className="more-section">
      <div className="section-heading section-heading--compact">
        <div>
          <p className="eyebrow">ONE APP. MORE WAYS.</p>
          <h2>More with Portex</h2>
        </div>
        <span className="section-heading__sidecopy">Built around your day</span>
      </div>
      <div className="more-grid">
        {items.map((item) => (
          <button type="button" className="more-card" key={item.label} onClick={item.action}>
            <span className="more-card__icon">
              <Icon name={item.icon} size={20} />
            </span>
            <span className="more-card__label">{item.label}</span>
            <span className="more-card__detail">{item.detail}</span>
            <Icon name="chevronRight" size={15} className="more-card__arrow" />
          </button>
        ))}
      </div>
    </section>
  );
}

function BottomNav({ activePanel, onNavigate }) {
  const items = [
    { id: 'home', label: 'Book', icon: 'home' },
    { id: 'orders', label: 'Orders', icon: 'receipt' },
    { id: 'blogs', label: 'Blogs', icon: 'book' },
    { id: 'account', label: 'Account', icon: 'user' },
  ];
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {items.map((item) => (
        <button
          key={item.id}
          className={activePanel === item.id ? 'bottom-nav__item is-active' : 'bottom-nav__item'}
          onClick={() => onNavigate(item.id)}
          type="button"
        >
          <Icon name={item.icon} size={19} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

function ModalContent({
  modal,
  orders,
  onCancelOrder,
  busyOrderId,
  savedAccount,
  user,
  onSaveAccount,
  onSignOut,
  onGoogleSignIn,
  isGoogleSignInLoading,
  isGsiReady,
  authError,
  onSelectCategory,
  bookingSummary,
  onSubmitBooking,
  isSubmitting,
  apiError,
  onStartBooking,
  onClose,
}) {
  if (modal === 'orders') {
    return (
      <OrdersModal
        orders={orders}
        onCancelOrder={onCancelOrder}
        busyOrderId={busyOrderId}
        actionError={apiError}
        onStartBooking={onStartBooking}
        onClose={onClose}
      />
    );
  }
  if (modal === 'blogs') {
    return (
      <BlogsModal
        onSelectCategory={(id) => {
          onSelectCategory(id);
          onClose();
          document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        onClose={onClose}
      />
    );
  }
  if (modal === 'account') {
    return (
      <AccountModal
        savedAccount={savedAccount}
        user={user}
        onSaveAccount={onSaveAccount}
        onSignOut={onSignOut}
        onGoogleSignIn={onGoogleSignIn}
        isGoogleSignInLoading={isGoogleSignInLoading}
        isGsiReady={isGsiReady}
        authError={authError}
        onClose={onClose}
      />
    );
  }
  if (modal === 'business') {
    return (
      <Modal
        eyebrow="PORTEX BUSINESS"
        title="Portex for business"
        subtitle="A simpler way to move your business forward."
        onClose={onClose}
      >
        <div className="business-panel">
          <span className="business-panel__icon">
            <Icon name="receipt" size={23} />
          </span>
          <h3>Business deliveries, organised.</h3>
          <p>
            Centralise your local and intercity movement with scheduled pickups, fleet choices and one place to manage
            your requests.
          </p>
          <button
            className="button button--primary"
            type="button"
            onClick={() => {
              onSelectCategory('city-logistics');
              onClose();
            }}
          >
            Explore fleet <Icon name="arrow" size={16} />
          </button>
        </div>
      </Modal>
    );
  }
  if (modal === 'booking' && bookingSummary) {
    return (
      <Modal
        eyebrow="BOOKING REQUEST"
        title="Review booking details"
        subtitle="The request is saved after the API confirms it."
        onClose={onClose}
      >
        <div className="booking-confirm">
          <div>
            <span>Service</span>
            <strong>{bookingSummary.category}</strong>
          </div>
          <div>
            <span>Vehicle</span>
            <strong>{bookingSummary.vehicle}</strong>
          </div>
          <div>
            <span>Pickup</span>
            <strong>{bookingSummary.pickup}</strong>
          </div>
          {bookingSummary.stop ? (
            <div>
              <span>Stop</span>
              <strong>{bookingSummary.stop}</strong>
            </div>
          ) : null}
          <div>
            <span>Delivery</span>
            <strong>{bookingSummary.drop}</strong>
          </div>
          <div>
            <span>Pickup time</span>
            <strong>{bookingSummary.pickupWindow}</strong>
          </div>
          <div>
            <span>Route estimate</span>
            <strong>
              {bookingSummary.distanceKm} km · {bookingSummary.durationMin} min
              {bookingSummary.isApproximate ? ' · approximate' : ''}
            </strong>
          </div>
          <div className="booking-confirm__fare">
            <span>Estimated fare</span>
            <strong>₹{bookingSummary.fare}</strong>
          </div>
          {bookingSummary.toll > 0 ? (
            <p className="booking-confirm__note">
              Includes an estimated highway toll. Final charges may change after route and vehicle confirmation.
            </p>
          ) : null}
          {apiError ? (
            <p className="booking-error" role="alert">
              {apiError}
            </p>
          ) : null}
          <button
            className="button button--primary button--full"
            type="button"
            onClick={onSubmitBooking}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Submitting request…' : 'Submit booking request'} <Icon name="arrow" size={16} />
          </button>
        </div>
      </Modal>
    );
  }
  return null;
}

export default function App() {
  const [activeCategory, setActiveCategory] = useState('ride');
  const [selectedVehicle, setSelectedVehicle] = useState(getInitialVehicle('ride'));
  const [pickup, setPickup] = useState(DEFAULT_PICKUP);
  const [drop, setDrop] = useState(DEFAULT_DROP);
  const [stop, setStop] = useState(EMPTY_STOP);
  const [stopEnabled, setStopEnabled] = useState(false);
  const [addressErrors, setAddressErrors] = useState({ pickup: '', drop: '', stop: '' });
  const [geocoding, setGeocoding] = useState({ pickup: false, drop: false, stop: false });
  const [activeTarget, setActiveTarget] = useState('pickup');
  const [focusedField, setFocusedField] = useState(null);
  const [suggestionsByTarget, setSuggestionsByTarget] = useState({ pickup: [], drop: [], stop: [] });
  const [scheduled, setScheduled] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:30');
  const [promoApplied, setPromoApplied] = useState(false);
  const [routeMetrics, setRouteMetrics] = useState(() => {
    const distanceKm =
      calculateHaversineDistance(DEFAULT_PICKUP.lat, DEFAULT_PICKUP.lng, DEFAULT_DROP.lat, DEFAULT_DROP.lng) * 1.38;
    return { distanceKm, durationMin: Math.max(1, Math.round(distanceKm * 2.8)), isApproximate: true };
  });
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [theme, setTheme] = useState('light');
  const [panel, setPanel] = useState('home');
  const [bookingSummary, setBookingSummary] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState('');
  const [orders, setOrders] = useState([]);
  const [savedAccount, setSavedAccount] = useState(null);
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState('');
  const [isGoogleSignInLoading, setIsGoogleSignInLoading] = useState(false);
  const [isGsiReady, setIsGsiReady] = useState(false);
  const [isNativeApp, setIsNativeApp] = useState(false);
  const [cargoDescription, setCargoDescription] = useState('');
  const [bookAfterProfileSave, setBookAfterProfileSave] = useState(false);
  const [apiError, setApiError] = useState('');
  const nativeGoogleInitialization = useRef(null);
  const handleGoogleCredentialRef = useRef(null);
  const orderEmailRef = useRef('');
  const orderPhoneRef = useRef('');
  const geocodeSequenceRef = useRef({ pickup: 0, drop: 0, stop: 0 });
  const autocompleteSeqRef = useRef({ pickup: 0, drop: 0, stop: 0 });

  const activeService = useMemo(
    () => serviceCategories.find((item) => item.id === activeCategory) || serviceCategories[0],
    [activeCategory]
  );
  const vehicles = useMemo(() => getVehicles(activeCategory), [activeCategory]);
  const isIntercity = activeCategory === 'outstation' || activeCategory === 'outstation-logistics';
  const vehicleByType = useMemo(() => new Map(ALL_VEHICLES.map((vehicle) => [vehicle.type, vehicle])), []);
  const fareByType = useMemo(
    () =>
      Object.fromEntries(
        vehicles.map((vehicle) => [
          vehicle.type,
          calculatePorterFare(vehicleByType.get(vehicle.type), routeMetrics.distanceKm, isIntercity, promoApplied)
            .finalFare,
        ])
      ),
    [vehicles, vehicleByType, routeMetrics.distanceKm, isIntercity, promoApplied]
  );
  const fareDetails = useMemo(
    () =>
      selectedVehicle
        ? calculatePorterFare(
            vehicleByType.get(selectedVehicle.type),
            routeMetrics.distanceKm,
            isIntercity,
            promoApplied
          )
        : null,
    [selectedVehicle, vehicleByType, routeMetrics.distanceKm, isIntercity, promoApplied]
  );

  const syncOrders = useCallback(async (email = orderEmailRef.current, phone = orderPhoneRef.current) => {
    const apiBase = getApiBase();
    if (!apiBase || (!email && !phone)) return;
    const query = email ? `email=${encodeURIComponent(email)}` : `phone=${encodeURIComponent(phone)}`;
    try {
      const response = await fetch(`${apiBase}/bookings/dispatch?${query}`);
      if (!response.ok) return;
      const data = await response.json();
      if (!Array.isArray(data)) return;
      if (email && orderEmailRef.current !== email.toLowerCase()) return;
      const normalized = data.map((order) => ({
        ...order,
        status: String(order.status || 'SEARCHING_DRIVER').toUpperCase(),
      }));
      setOrders(normalized);
      try {
        window.localStorage.setItem(ORDERS_KEY, JSON.stringify(normalized));
      } catch {
        /* Storage may be disabled. */
      }
    } catch (error) {
      console.warn('Could not sync freight requests:', error);
    }
  }, []);

  const updateLocation = useCallback((target, location) => {
    const resolved = {
      ...location,
      geocoded: true,
      shortName: location.shortName || location.address,
      name: location.name || location.address.split(',')[0],
    };
    if (target === 'pickup') {
      setPickup(resolved);
      setAddressErrors((previous) => ({ ...previous, pickup: '' }));
    } else if (target === 'stop') {
      setStop(resolved);
      setAddressErrors((previous) => ({ ...previous, stop: '' }));
    } else {
      setDrop(resolved);
      setAddressErrors((previous) => ({ ...previous, drop: '' }));
    }
  }, []);

  const handleDetectLocation = useCallback(
    async (target = 'pickup', silent = false) => {
      setGeocoding((prev) => ({ ...prev, [target]: true }));
      setAddressErrors((prev) => ({ ...prev, [target]: '' }));
      try {
        const detected = await detectCurrentLocation();
        updateLocation(target, detected);
        setActiveTarget(target);
        if (!silent) {
          setToast(`Location detected for ${target}: ${detected.shortName}`);
        }
      } catch (error) {
        if (!silent) {
          const message = error instanceof Error ? error.message : 'Unable to detect your location.';
          setAddressErrors((prev) => ({ ...prev, [target]: message }));
          setToast(message);
        }
      } finally {
        setGeocoding((prev) => ({ ...prev, [target]: false }));
      }
    },
    [updateLocation]
  );

  useEffect(() => {
    setIsNativeApp(Capacitor.isNativePlatform());
    setSavedAccount(readAccount());
    setDate(getLocalDateValue());
    setUser(readUser());

    // Silently auto-detect pickup if user has already granted geolocation permission
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (status.state === 'granted') {
            void handleDetectLocation('pickup', true);
          }
        })
        .catch(() => {
          /* Permissions API may be unavailable. */
        });
    }
  }, [handleDetectLocation]);

  useEffect(() => {
    const storedUser = readUser();
    setUser(storedUser);
    const email = savedAccount?.email?.toLowerCase() || storedUser?.email?.toLowerCase() || '';
    const phone = savedAccount?.contactNumber || '';
    orderEmailRef.current = email;
    orderPhoneRef.current = phone;
    setOrders(readCachedOrders(email));
    if (email || phone) void syncOrders(email, phone);
  }, [savedAccount?.email, savedAccount?.contactNumber, syncOrders]);

  // Live address autocomplete when typing in UI fields
  useEffect(() => {
    if (!focusedField) return;
    const value =
      focusedField === 'pickup' ? pickup.address : focusedField === 'stop' ? stop.address : drop.address;
    const isAlreadyGeocoded =
      focusedField === 'pickup' ? pickup.geocoded : focusedField === 'stop' ? stop.geocoded : drop.geocoded;

    if (isAlreadyGeocoded || !value.trim() || value.trim().length < 3) {
      setSuggestionsByTarget((prev) => ({ ...prev, [focusedField]: [] }));
      return;
    }

    const seq = ++autocompleteSeqRef.current[focusedField];
    const targetField = focusedField;
    const timer = window.setTimeout(async () => {
      try {
        const results = await searchAddresses(value, 5);
        if (autocompleteSeqRef.current[targetField] === seq) {
          setSuggestionsByTarget((prev) => ({ ...prev, [targetField]: results }));
        }
      } catch {
        /* ignore transient search error */
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [focusedField, pickup.address, pickup.geocoded, drop.address, drop.geocoded, stop.address, stop.geocoded]);

  const resolveAddress = useCallback(
    async (target) => {
      const current = target === 'pickup' ? pickup : target === 'stop' ? stop : drop;
      if (!current.address.trim()) {
        if (target !== 'stop') {
          setAddressErrors((previous) => ({ ...previous, [target]: 'Enter a complete address.' }));
        }
        return;
      }
      if (current.geocoded) return;
      const sequence = ++geocodeSequenceRef.current[target];
      setGeocoding((previous) => ({ ...previous, [target]: true }));
      setAddressErrors((previous) => ({ ...previous, [target]: '' }));
      try {
        const result = await geocodeAddress(current.address);
        const latest = target === 'pickup' ? pickup : target === 'stop' ? stop : drop;
        if (geocodeSequenceRef.current[target] !== sequence || latest.address !== current.address) return;
        if (!result) throw new Error('We could not locate this address. Choose a result from suggestions or map.');
        updateLocation(target, result);
      } catch (error) {
        if (geocodeSequenceRef.current[target] === sequence) {
          setAddressErrors((previous) => ({
            ...previous,
            [target]: error instanceof Error ? error.message : 'Unable to find this address.',
          }));
        }
      } finally {
        if (geocodeSequenceRef.current[target] === sequence) {
          setGeocoding((previous) => ({ ...previous, [target]: false }));
        }
      }
    },
    [drop, pickup, stop, updateLocation]
  );

  function changeCategory(categoryId) {
    const nextCategory = serviceCategories.find((item) => item.id === categoryId);
    if (!nextCategory) return;
    setActiveCategory(categoryId);
    setSelectedVehicle(getInitialVehicle(categoryId));
    setScheduled(categoryId === 'outstation' || categoryId === 'outstation-logistics');
    setToast('');
    setApiError('');
  }

  function changeAddress(target, value) {
    const setLocation = target === 'pickup' ? setPickup : target === 'stop' ? setStop : setDrop;
    setLocation((previous) => ({ ...previous, address: value, geocoded: false }));
    setAddressErrors((previous) => ({ ...previous, [target]: '' }));
    setActiveTarget(target);
  }

  function handleSelectSuggestion(target, suggestion) {
    updateLocation(target, suggestion);
    setSuggestionsByTarget((prev) => ({ ...prev, [target]: [] }));
    setFocusedField(null);
  }

  function handleToggleStop() {
    if (stopEnabled) {
      setStopEnabled(false);
      setStop(EMPTY_STOP);
      setAddressErrors((prev) => ({ ...prev, stop: '' }));
      if (activeTarget === 'stop') setActiveTarget('drop');
    } else {
      setStopEnabled(true);
      setActiveTarget('stop');
    }
  }

  function swapLocations() {
    setPickup(drop);
    setDrop(pickup);
    setAddressErrors({ pickup: '', drop: '', stop: addressErrors.stop });
  }

  function navigate(nextPanel) {
    setPanel(nextPanel);
    if (['orders', 'blogs', 'account'].includes(nextPanel)) setModal(nextPanel);
    else setModal(null);
  }

  function openSchedule() {
    changeCategory('outstation');
    setScheduled(true);
    document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function handleStartBooking() {
    setApiError('');
    if (!pickup.address.trim() || !drop.address.trim()) {
      setAddressErrors({
        pickup: pickup.address.trim() ? '' : 'Enter a pickup address.',
        drop: drop.address.trim() ? '' : 'Enter a delivery address.',
        stop: '',
      });
      return;
    }
    const pickupNeedsResolve = !pickup.geocoded;
    const dropNeedsResolve = !drop.geocoded;
    if (pickupNeedsResolve || dropNeedsResolve) {
      setAddressErrors({
        pickup: pickupNeedsResolve ? 'Choose this address on the map or wait for address lookup.' : '',
        drop: dropNeedsResolve ? 'Choose this address on the map or wait for address lookup.' : '',
        stop: '',
      });
      if (pickupNeedsResolve) void resolveAddress('pickup');
      if (dropNeedsResolve) void resolveAddress('drop');
      return;
    }
    if (scheduled) {
      const selectedDate = new Date(`${date}T${time || '00:00'}`);
      if (!date || !time || Number.isNaN(selectedDate.getTime()) || selectedDate.getTime() < Date.now()) {
        setApiError('Choose a future pickup date and time.');
        return;
      }
    }
    try {
      const base = buildBookingSummary({
        category: activeService,
        vehicle: selectedVehicle,
        pickup: pickup.address,
        drop: drop.address,
        scheduled,
        date,
        time,
      });
      setBookingSummary({
        ...base,
        stop: stopEnabled && stop.address.trim() ? stop.address.trim() : '',
        distanceKm: routeMetrics.distanceKm.toFixed(1),
        durationMin: routeMetrics.durationMin,
        isApproximate: routeMetrics.isApproximate,
        fare: fareDetails.finalFare,
        toll: fareDetails.estimatedToll,
        vehicleType: selectedVehicle.type,
      });
      if (!savedAccount?.fullName || !savedAccount.contactNumber || !savedAccount.email) {
        setBookAfterProfileSave(true);
        setModal('account');
        return;
      }
      setModal('booking');
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Check your booking details and try again.');
    }
  }

  async function submitBooking() {
    if (!bookingSummary || !savedAccount) return;
    const apiBase = getApiBase();
    if (!apiBase) {
      setApiError('Set NEXT_PUBLIC_API_URL in the Android build environment before submitting a booking.');
      return;
    }
    setIsSubmitting(true);
    setApiError('');
    const bookingRefId = `PTX-${
      crypto.randomUUID ? crypto.randomUUID().slice(0, 8).toUpperCase() : Date.now().toString().slice(-8)
    }`;
    const dispatchedAt = new Date().toISOString();
    const pickupWindow = scheduled ? `${date} at ${time}` : 'As soon as possible';
    try {
      const response = await fetch(`${apiBase}/bookings/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingRefId,
          customerName: savedAccount.fullName,
          customerPhone: savedAccount.contactNumber,
          customerEmail: savedAccount.email,
          pickupAddress: pickup.address,
          dropAddress: drop.address,
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          dropLat: drop.lat,
          dropLng: drop.lng,
          vehicleName: selectedVehicle.name,
          vehicleType: selectedVehicle.type,
          cargoDesc: cargoDescription.trim() || `${activeService.label} request`,
          paymentMode: 'COD',
          fare: fareDetails.finalFare,
          distanceKm: routeMetrics.distanceKm,
          durationMin: routeMetrics.durationMin,
          isApproximate: routeMetrics.isApproximate,
          pickupWindow,
          dispatchedAt,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.booking) {
        throw new Error(data?.message || 'The booking service could not save this request. Please try again.');
      }
      const savedOrder = { ...data.booking, status: String(data.booking.status || 'SEARCHING_DRIVER').toUpperCase() };
      const nextOrders = [savedOrder, ...orders.filter((order) => order.id !== savedOrder.id)];
      setOrders(nextOrders);
      try {
        window.localStorage.setItem(ORDERS_KEY, JSON.stringify(nextOrders));
      } catch {
        /* Order sync remains available from the API. */
      }
      setModal(null);
      setBookingSummary(null);
      setToast(`Request ${savedOrder.id} was saved. Portex will confirm availability and the final fare.`);
      void syncOrders(savedAccount.email.toLowerCase());
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Could not submit the booking request.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSaveAccount(details) {
    try {
      const saved = saveAccountDetails(window.localStorage, details);
      const previousEmail = orderEmailRef.current;
      setSavedAccount(saved);
      orderEmailRef.current = saved.email.toLowerCase();
      orderPhoneRef.current = saved.contactNumber;
      if (previousEmail && previousEmail !== saved.email.toLowerCase()) {
        setOrders([]);
        try {
          window.localStorage.removeItem(ORDERS_KEY);
        } catch {
          /* Storage may be unavailable. */
        }
      }
      setBookAfterProfileSave(false);
      setModal(bookAfterProfileSave ? 'booking' : null);
      setToast('Contact details saved for your next booking.');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to save these details.');
    }
  }

  function handleSignOut() {
    try {
      window.localStorage.removeItem(USER_KEY);
      window.localStorage.removeItem(ACCOUNT_KEY);
      window.localStorage.removeItem(ORDERS_KEY);
    } catch {
      /* Ignore unavailable local storage. */
    }
    setUser(null);
    setSavedAccount(null);
    setOrders([]);
    orderEmailRef.current = '';
    orderPhoneRef.current = '';
    setModal(null);
    setToast('You have signed out.');
  }

  const handleGoogleCredentialResponse = useCallback(
    async (response) => {
      const idToken = response?.credential;
      if (!idToken) throw new Error('Google did not return an ID token.');
      const apiBase = getApiBase();
      if (!apiBase) throw new Error('Google sign-in needs NEXT_PUBLIC_API_URL in the Android build environment.');
      setIsGoogleSignInLoading(true);
      try {
        const result = await fetch(`${apiBase}/auth/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        const data = await result.json().catch(() => ({}));
        if (!result.ok || !data?.user) throw new Error(data?.message || 'Google could not verify this account.');
        const nextUser = {
          name: data.user.name,
          email: data.user.email,
          picture: data.user.picture || '',
          sub: data.user.googleId || data.user.id,
          isSignedIn: true,
          isGoogleVerified: true,
        };
        const previousEmail = orderEmailRef.current;
        setUser(nextUser);
        try {
          window.localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
        } catch {
          /* Session remains available in memory. */
        }
        orderEmailRef.current = nextUser.email.toLowerCase();
        if (previousEmail && previousEmail !== nextUser.email.toLowerCase()) {
          setOrders([]);
          try {
            window.localStorage.removeItem(ORDERS_KEY);
          } catch {
            /* Storage may be unavailable. */
          }
        }
        setAuthError('');
        let hasPhone = false;
        setSavedAccount((previous) => {
          hasPhone = Boolean(previous?.contactNumber);
          const nextAccount = previous
            ? { ...previous, fullName: nextUser.name, email: nextUser.email, authProvider: 'google' }
            : { fullName: nextUser.name, email: nextUser.email, contactNumber: '', authProvider: 'google' };
          if (hasPhone) {
            try {
              window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(nextAccount));
            } catch {
              /* ignore */
            }
          }
          return nextAccount;
        });
        void syncOrders(nextUser.email.toLowerCase(), orderPhoneRef.current);
        setToast(`Signed in with Google as ${nextUser.email}`);
        if (bookAfterProfileSave && hasPhone) {
          setBookAfterProfileSave(false);
          setModal('booking');
        } else if (hasPhone) {
          setModal(null);
        } else {
          setModal('account');
        }
      } finally {
        setIsGoogleSignInLoading(false);
      }
    },
    [bookAfterProfileSave, syncOrders]
  );

  useEffect(() => {
    handleGoogleCredentialRef.current = handleGoogleCredentialResponse;
  }, [handleGoogleCredentialResponse]);

  // Initialize Google Identity Services strictly once per page load + check OAuth2 hash redirect
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Handle OAuth2 implicit id_token redirect if returned in URL hash
    if (window.location.hash && window.location.hash.includes('id_token=')) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const hashToken = hashParams.get('id_token');
      if (hashToken) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        void handleGoogleCredentialRef.current?.({ credential: hashToken }).catch((error) => {
          setAuthError(error instanceof Error ? error.message : 'Google sign-in could not be completed.');
          setModal('account');
        });
      }
    }

    if (isNativeApp || !GOOGLE_CLIENT_ID) return;

    const initializeOnce = () => {
      if (!window.google?.accounts?.id) return false;
      if (window.__portexGsiInitialized !== GOOGLE_CLIENT_ID) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            void handleGoogleCredentialRef.current?.(response).catch((error) => {
              setAuthError(error instanceof Error ? error.message : 'Google sign-in could not be completed.');
            });
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        window.__portexGsiInitialized = GOOGLE_CLIENT_ID;
      }
      setIsGsiReady(true);
      return true;
    };

    if (initializeOnce()) return;

    let script = document.getElementById('google-gsi-client');
    if (!script) {
      script = document.createElement('script');
      script.id = 'google-gsi-client';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    const onLoad = () => {
      initializeOnce();
    };
    script.addEventListener('load', onLoad);
    return () => {
      script?.removeEventListener('load', onLoad);
    };
  }, [isNativeApp]);

  async function handleGoogleSignIn() {
    setAuthError('');
    if (!GOOGLE_CLIENT_ID) {
      setAuthError('Google sign-in is not configured. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID for this app.');
      return;
    }
    if (Capacitor.isNativePlatform()) {
      setIsGoogleSignInLoading(true);
      try {
        if (!nativeGoogleInitialization.current) {
          nativeGoogleInitialization.current = SocialLogin.initialize({
            google: { webClientId: GOOGLE_CLIENT_ID, mode: 'online' },
          });
        }
        await nativeGoogleInitialization.current;
        const result = await SocialLogin.login({ provider: 'google', options: {} });
        const token = result.result && 'idToken' in result.result ? result.result.idToken : null;
        if (!token) throw new Error('Google did not return an ID token.');
        await handleGoogleCredentialResponse({ credential: token });
      } catch (error) {
        setAuthError(error instanceof Error ? error.message : 'Google sign-in failed. Please try again.');
      } finally {
        setIsGoogleSignInLoading(false);
      }
      return;
    }

    const google = window.google;
    if (google?.accounts?.id) {
      google.accounts.id.prompt((notice) => {
        if (notice.isNotDisplayed?.() || notice.isSkippedMoment?.()) {
          setAuthError('One-Tap was dismissed by browser; click the Google button above or save your contact details.');
        }
      });
      return;
    }

    setAuthError('Google sign-in is still loading. Try again in a moment.');
  }

  async function cancelOrder(orderId) {
    const apiBase = getApiBase();
    if (!apiBase) return;
    setBusyOrderId(orderId);
    try {
      const response = await fetch(`${apiBase}/bookings/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Customer cancellation' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.message || 'This request can no longer be cancelled.');
      setApiError('');
      setOrders((previous) => {
        const updated = previous.map((order) => (order.id === orderId ? { ...order, status: 'CANCELLED' } : order));
        try {
          window.localStorage.setItem(ORDERS_KEY, JSON.stringify(updated));
        } catch {
          /* API status is still updated. */
        }
        return updated;
      });
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Unable to cancel this request.');
    } finally {
      setBusyOrderId('');
    }
  }

  const selectedPickupWindow = scheduled ? `${date} · ${time}` : 'Now';

  return (
    <div className={`app-shell theme-${theme}`}>
      <div className="ambient ambient--one" />
      <div className="ambient ambient--two" />

      <header className="topbar">
        <div className="topbar__inner">
          <a className="brand-link" href="#top" aria-label="Portex home">
            <BrandMark />
          </a>
          <div className="topbar__location">
            <span className="topbar__location-icon">
              <Icon name="pin" size={16} />
            </span>
            <span>
              <small>You&apos;re booking in</small>
              <strong>
                Delhi NCR <Icon name="chevron" size={13} />
              </strong>
            </span>
          </div>
          <nav className="topbar__nav" aria-label="Header navigation">
            <a href="#fleet">Our fleet</a>
            <a href="#how-it-works">How it works</a>
            <button type="button" className="topbar__nav-button" onClick={() => setModal('business')}>
              Business
            </button>
            <button type="button" className="topbar__nav-button" onClick={() => navigate('blogs')}>
              Blogs
            </button>
          </nav>
          <div className="topbar__actions">
            <button
              className="theme-toggle"
              type="button"
              onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            </button>
            <button
              className="icon-button topbar__bell"
              type="button"
              aria-label="Open booking updates"
              onClick={() => navigate('orders')}
            >
              <Icon name="bell" size={18} />
              <span />
            </button>
            <button className="profile-button" type="button" onClick={() => navigate('account')}>
              <span className="profile-button__avatar">
                <Icon name="user" size={15} />
              </span>
              <span>{user?.name?.split(' ')[0] || savedAccount?.fullName?.split(' ')[0] || 'Account'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content" id="top">
        <section className="hero-section">
          <div className="hero-copy">
            <div className="hero-kicker">
              <span className="hero-kicker__dot" /> EVERY MOVE, MADE SIMPLE
            </div>
            <h1>
              Move anything.
              <br />
              <span>Bike to truck.</span>
            </h1>
            <p>
              Rides and on-demand logistics across Delhi NCR.
              <br className="desktop-break" /> One app, the right vehicle, wherever you&apos;re headed.
            </p>
            <div className="hero-trust">
              <span>
                <Icon name="shield" size={15} /> Multiple fleet types
              </span>
              <i />
              <span>
                <Icon name="clock" size={15} /> On-demand &amp; scheduled
              </span>
            </div>
          </div>
          <div className="hero-side-card">
            <div className="hero-side-card__visual">
              <span className="orbit orbit--outer" />
              <span className="orbit orbit--inner" />
              <span className="hero-side-card__vehicle">🛵</span>
              <span className="hero-side-card__spark">✦</span>
            </div>
            <div className="hero-side-card__text">
              <span>YOUR CITY. YOUR CALL.</span>
              <strong>
                From a quick ride
                <br />
                to a full truckload.
              </strong>
              <small>One fleet. Four ways to move.</small>
            </div>
          </div>
        </section>

        <section className="service-section" aria-labelledby="service-heading">
          <div className="section-heading section-heading--service">
            <div>
              <p className="eyebrow">START WITH WHAT YOU NEED</p>
              <h2 id="service-heading">How can we help you move?</h2>
            </div>
            <span className="service-section__note">Choose a service to see your fleet</span>
          </div>
          <ServiceTabs activeCategory={activeCategory} onChange={changeCategory} />
        </section>

        <section className="booking-layout" id="booking-form">
          <BookingCard
            category={activeService}
            pickup={pickup}
            drop={drop}
            stop={stop}
            stopEnabled={stopEnabled}
            onPickupChange={(value) => changeAddress('pickup', value)}
            onDropChange={(value) => changeAddress('drop', value)}
            onStopChange={(value) => changeAddress('stop', value)}
            onPickupBlur={() => {
              window.setTimeout(() => setFocusedField((curr) => (curr === 'pickup' ? null : curr)), 150);
              void resolveAddress('pickup');
            }}
            onDropBlur={() => {
              window.setTimeout(() => setFocusedField((curr) => (curr === 'drop' ? null : curr)), 150);
              void resolveAddress('drop');
            }}
            onStopBlur={() => {
              window.setTimeout(() => setFocusedField((curr) => (curr === 'stop' ? null : curr)), 150);
              void resolveAddress('stop');
            }}
            onPickupFocus={() => {
              setActiveTarget('pickup');
              setFocusedField('pickup');
            }}
            onDropFocus={() => {
              setActiveTarget('drop');
              setFocusedField('drop');
            }}
            onStopFocus={() => {
              setActiveTarget('stop');
              setFocusedField('stop');
            }}
            onToggleStop={handleToggleStop}
            onSwap={swapLocations}
            onDetectLocation={(target) => void handleDetectLocation(target)}
            suggestionsByTarget={suggestionsByTarget}
            focusedField={focusedField}
            onSelectSuggestion={handleSelectSuggestion}
            scheduled={scheduled}
            onScheduledChange={setScheduled}
            date={date}
            time={time}
            onDateChange={setDate}
            onTimeChange={setTime}
            activeTarget={activeTarget}
            setActiveTarget={setActiveTarget}
            addressErrors={addressErrors}
            geocoding={geocoding}
            cargoDescription={cargoDescription}
            onCargoDescriptionChange={setCargoDescription}
          />
          <RouteMap
            pickup={pickup}
            drop={drop}
            stop={stopEnabled && stop.geocoded ? stop : null}
            activeTarget={activeTarget}
            setActiveTarget={setActiveTarget}
            onSelectLocation={updateLocation}
            onRouteCalculated={(distanceKm, durationMin, isApproximate) =>
              setRouteMetrics({ distanceKm, durationMin, isApproximate })
            }
            distanceKm={routeMetrics.distanceKm}
            durationMin={routeMetrics.durationMin}
            isApproximate={routeMetrics.isApproximate}
            theme={theme}
            onDetectError={(msg) => setToast(msg)}
          />
        </section>

        <section className="fleet-wrap" id="fleet">
          <FleetSection
            category={activeService}
            vehicles={vehicles}
            selectedVehicle={selectedVehicle}
            fareByType={fareByType}
            onSelectVehicle={setSelectedVehicle}
          />
          <div className="booking-bar surface-card">
            <div className="booking-bar__selection">
              <span className="booking-bar__emoji">{selectedVehicle.emoji}</span>
              <div>
                <small>YOUR SELECTION</small>
                <strong>{selectedVehicle.name}</strong>
                <span>
                  {selectedPickupWindow} · {routeMetrics.distanceKm.toFixed(1)} km
                  {routeMetrics.isApproximate ? ' approx.' : ''}
                </span>
              </div>
            </div>
            <div className="booking-bar__note">
              <Icon name="shield" size={15} /> Final fare shown before you confirm
            </div>
            <button
              className="button button--primary booking-bar__button"
              onClick={handleStartBooking}
              type="button"
            >
              Review request · ₹{fareDetails.finalFare} <Icon name="arrow" size={17} />
            </button>
          </div>
          {apiError ? (
            <p className="booking-error" role="alert">
              {apiError}
            </p>
          ) : null}
          {toast ? (
            <div className="toast-message" role="status">
              <span className="toast-message__icon">
                <Icon name="check" size={16} />
              </span>
              <div>
                <strong>Portex update</strong>
                <span>{toast}</span>
              </div>
              <button type="button" onClick={() => setToast('')} aria-label="Dismiss message">
                <Icon name="close" size={15} />
              </button>
            </div>
          ) : null}
        </section>

        <section className="support-row" id="how-it-works">
          <DispatchCard />
          <div className="support-copy">
            <span className="support-copy__tag">SIMPLE FROM START TO FINISH</span>
            <strong>Book in a few taps.</strong>
            <span>Choose your service, share the route and pick the vehicle that works for you.</span>
          </div>
        </section>

        <div className="lower-grid">
          <OfferCard promoApplied={promoApplied} onTogglePromo={() => setPromoApplied((prev) => !prev)} />
          <div className="why-card surface-card">
            <p className="eyebrow">WHY PORTEX</p>
            <h2>More than just a ride.</h2>
            <div className="why-list">
              <span>
                <i>
                  <Icon name="check" size={14} />
                </i>{' '}
                One fleet for people and parcels
              </span>
              <span>
                <i>
                  <Icon name="check" size={14} />
                </i>{' '}
                Flexible now or scheduled bookings
              </span>
              <span>
                <i>
                  <Icon name="check" size={14} />
                </i>{' '}
                Route details before you confirm
              </span>
            </div>
            <div className="why-card__footer">
              <span>Designed for the way your city moves</span>
              <Icon name="route" size={23} />
            </div>
          </div>
        </div>

        <section id="more">
          <MoreServices onSchedule={openSchedule} onBusiness={() => setModal('business')} />
        </section>
      </main>

      <footer className="footer">
        <BrandMark />
        <span>© {new Date().getFullYear()} Portex Mobility. Built to move your world.</span>
        <div>
          <a href="#fleet">Explore fleet</a>
          <button type="button" onClick={() => navigate('blogs')}>
            Blogs
          </button>
          <button type="button" onClick={() => navigate('account')}>
            Account
          </button>
          <a href="#more">Services</a>
        </div>
      </footer>

      <BottomNav activePanel={panel} onNavigate={navigate} />

      <ModalContent
        modal={modal}
        orders={orders}
        onCancelOrder={cancelOrder}
        busyOrderId={busyOrderId}
        savedAccount={savedAccount}
        user={user}
        onSaveAccount={handleSaveAccount}
        onSignOut={handleSignOut}
        onGoogleSignIn={handleGoogleSignIn}
        isGoogleSignInLoading={isGoogleSignInLoading}
        isGsiReady={isGsiReady}
        authError={authError}
        onSelectCategory={changeCategory}
        bookingSummary={bookingSummary}
        onSubmitBooking={submitBooking}
        isSubmitting={isSubmitting}
        apiError={apiError}
        onStartBooking={() => {
          setModal(null);
          setPanel('home');
          document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        onClose={() => {
          setModal(null);
          setPanel('home');
          setBookAfterProfileSave(false);
        }}
      />
    </div>
  );
}
