import { useMemo, useState } from 'react';
import Icon from './components/Icon.jsx';
import RouteMap from './components/RouteMap.jsx';
import Modal from './components/Modal.jsx';
import OrdersModal from './components/OrdersModal.jsx';
import AccountModal from './components/AccountModal.jsx';
import BlogsModal from './components/BlogsModal.jsx';
import { getInitialVehicle, getVehicles, serviceCategories } from './data/fleet.js';
import { buildBookingSummary, getLocalDateValue } from './lib/booking.js';
import { loadSavedAccount, saveAccountDetails } from './lib/account.js';

const initialPickup = 'Connaught Place, New Delhi';
const initialDrop = 'Nehru Place, New Delhi';

function BrandMark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <span className="brand-mark__symbol"><Icon name="route" size={22} strokeWidth={2.2} /></span>
      <span className="brand-mark__word">portex<span>.</span></span>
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
          <span className="service-tab__icon"><Icon name={category.icon} size={20} /></span>
          <span className="service-tab__copy"><strong>{category.label}</strong><small>{category.shortLabel}</small></span>
        </button>
      ))}
    </div>
  );
}

function LocationField({ label, value, onChange, marker, placeholder }) {
  return (
    <label className="location-field">
      <span className={`location-field__marker location-field__marker--${marker}`} />
      <span className="location-field__content">
        <span className="location-field__label">{label}</span>
        <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={label} />
      </span>
      <span className="location-field__gps"><Icon name="location" size={13} /> PIN</span>
    </label>
  );
}

function ScheduleControls({ scheduled, onScheduledChange, date, time, onDateChange, onTimeChange }) {
  const today = getLocalDateValue();
  return (
    <div className="schedule-section">
      <div className="schedule-section__top">
        <div><span className="eyebrow">PICKUP TIME</span><strong>{scheduled ? 'Schedule your pickup' : 'Ready when you are'}</strong></div>
        <div className="schedule-switch" role="group" aria-label="Pickup timing">
          <button type="button" onClick={() => onScheduledChange(false)} className={!scheduled ? 'is-active' : ''}><Icon name="clock" size={14} /> Now</button>
          <button type="button" onClick={() => onScheduledChange(true)} className={scheduled ? 'is-active' : ''}><Icon name="calendar" size={14} /> Schedule</button>
        </div>
      </div>
      {scheduled ? (
        <div className="schedule-inputs">
          <label><span>Date</span><input type="date" min={today} value={date} onChange={(event) => onDateChange(event.target.value)} /></label>
          <label><span>Pickup time</span><input type="time" value={time} onChange={(event) => onTimeChange(event.target.value)} /></label>
        </div>
      ) : (
        <p className="schedule-note"><span className="live-dot" /> Book now and connect with the nearest available driver.</p>
      )}
    </div>
  );
}

function BookingCard({
  category,
  pickup,
  drop,
  onPickupChange,
  onDropChange,
  onSwap,
  scheduled,
  onScheduledChange,
  date,
  time,
  onDateChange,
  onTimeChange,
  stop,
  stopEnabled,
  onToggleStop,
  onStopChange,
}) {
  const isOutstation = category.id === 'outstation';
  const isFreight = category.id.includes('logistics');
  const pickupLabel = isFreight ? 'PICKUP ADDRESS' : 'PICKUP';
  const dropLabel = isFreight ? 'DROP ADDRESS' : 'DROP';
  return (
    <section className="booking-card surface-card" aria-label="Booking details">
      <div className="booking-card__heading">
        <div>
          <p className="eyebrow">YOUR ROUTE</p>
          <h2>{isFreight ? 'Where should we collect?' : 'Where are you headed?'}</h2>
          <p>{isFreight ? 'Share your pickup and delivery locations.' : 'Add your pickup and destination to get started.'}</p>
        </div>
        <span className="booking-card__route-icon"><Icon name="route" size={19} /></span>
      </div>
      <div className="location-stack">
        <LocationField label={pickupLabel} value={pickup} onChange={onPickupChange} marker="pickup" placeholder="Search pickup location" />
        <button className="swap-button" type="button" aria-label="Swap pickup and drop" onClick={onSwap}><Icon name="swap" size={17} /></button>
        <div className="location-stack__connector" />
        <LocationField label={dropLabel} value={drop} onChange={onDropChange} marker="drop" placeholder="Search drop location" />
        {stopEnabled ? <LocationField label="ADDITIONAL STOP" value={stop} onChange={onStopChange} marker="stop" placeholder="Add a stop along the way" /> : null}
      </div>
      <div className="booking-card__actions">
        <button className="text-action" type="button" onClick={onToggleStop}><Icon name="plus" size={15} /> {stopEnabled ? 'Remove stop' : 'Add stop'}</button>
        <span className="booking-card__hint"><Icon name="shield" size={14} /> Route details</span>
      </div>
      {isOutstation ? (
        <ScheduleControls
          scheduled={scheduled}
          onScheduledChange={onScheduledChange}
          date={date}
          time={time}
          onDateChange={onDateChange}
          onTimeChange={onTimeChange}
        />
      ) : null}
    </section>
  );
}

function VehicleCard({ vehicle, selected, onSelect }) {
  return (
    <button
      type="button"
      className={`vehicle-card vehicle-card--${vehicle.accent} ${selected ? 'vehicle-card--selected' : ''}`}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <span className="vehicle-card__top">
        <span className="vehicle-card__emoji" aria-hidden="true">{vehicle.emoji}</span>
        <span className={`vehicle-card__radio ${selected ? 'is-checked' : ''}`}>{selected ? <Icon name="check" size={11} strokeWidth={2.8} /> : null}</span>
      </span>
      <span className="vehicle-card__name">{vehicle.name}</span>
      <span className="vehicle-card__subtitle">{vehicle.subtitle}</span>
      <span className="vehicle-card__meta"><span>{vehicle.capacity}</span><span>{vehicle.eta}</span></span>
      <span className="vehicle-card__footer"><span>{vehicle.priceLabel}</span><Icon name="arrow" size={16} /></span>
    </button>
  );
}

function FleetSection({ category, vehicles, selectedVehicle, onSelectVehicle }) {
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
      <div className="dispatch-card__icon"><Icon name="route" size={19} /></div>
      <div className="dispatch-card__content"><strong>Delhi NCR dispatch network</strong><span>Indicative dispatch <b>~ 8 min</b></span></div>
      <div className="dispatch-bars" aria-hidden="true"><i /><i /><i /><i /></div>
    </section>
  );
}

function OfferCard() {
  return (
    <section className="offer-card">
      <div className="offer-card__glow" />
      <div className="offer-card__content">
        <span className="offer-card__tag">A LITTLE EXTRA, ON US</span>
        <p className="offer-card__kicker">YOUR FIRST PORTEX RUN</p>
        <h2>Move more.<br /><span>Spend less.</span></h2>
        <p>Get 20% off your next delivery booking.</p>
        <div className="offer-card__bottom"><span className="offer-code">PORTEX20</span><span className="offer-card__fineprint">New customers · T&amp;C apply</span></div>
      </div>
      <div className="offer-art" aria-hidden="true"><span className="offer-art__ring offer-art__ring--one" /><span className="offer-art__ring offer-art__ring--two" /><span className="offer-art__box">▧</span><span className="offer-art__spark offer-art__spark--one">✦</span><span className="offer-art__spark offer-art__spark--two">✧</span></div>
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
      <div className="section-heading section-heading--compact"><div><p className="eyebrow">ONE APP. MORE WAYS.</p><h2>More with Portex</h2></div><span className="section-heading__sidecopy">Built around your day</span></div>
      <div className="more-grid">
        {items.map((item) => (
          <button type="button" className="more-card" key={item.label} onClick={item.action}>
            <span className="more-card__icon"><Icon name={item.icon} size={20} /></span>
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
  const navItems = [
    { id: 'home', label: 'Book', icon: 'home' },
    { id: 'orders', label: 'Orders', icon: 'receipt' },
    { id: 'blogs', label: 'Blogs', icon: 'book' },
    { id: 'account', label: 'Account', icon: 'user' },
  ];
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {navItems.map((item) => (
        <button key={item.id} className={activePanel === item.id ? 'bottom-nav__item is-active' : 'bottom-nav__item'} onClick={() => onNavigate(item.id)} type="button">
          <Icon name={item.icon} size={19} /><span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

function ModalContent({ modal, orders, onUpdateOrderStatus, savedAccount, onSaveAccount, onSelectCategory, onClose }) {
  if (modal === 'orders') {
    return (
      <OrdersModal
        orders={orders}
        onUpdateOrderStatus={onUpdateOrderStatus}
        onClose={onClose}
      />
    );
  }
  if (modal === 'blogs') {
    return (
      <BlogsModal
        onSelectCategory={(categoryId) => {
          onSelectCategory(categoryId);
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
        onSaveAccount={onSaveAccount}
        onClose={onClose}
      />
    );
  }
  if (modal === 'business') {
    return (
      <Modal eyebrow="PORTEX BUSINESS" title="Portex for business" subtitle="A simpler way to move your business forward." onClose={onClose}>
        <div className="business-panel"><span className="business-panel__icon"><Icon name="receipt" size={23} /></span><h3>Business deliveries, organised.</h3><p>Centralise your local and intercity movement with scheduled pickups, fleet choices and one place to manage your requests.</p><button className="button button--primary" type="button" onClick={onClose}>Explore fleet <Icon name="arrow" size={16} /></button></div>
      </Modal>
    );
  }
  return null;
}

export default function App() {
  const [activeCategory, setActiveCategory] = useState('ride');
  const [selectedVehicle, setSelectedVehicle] = useState(getInitialVehicle('ride'));
  const [pickup, setPickup] = useState(initialPickup);
  const [drop, setDrop] = useState(initialDrop);
  const [stop, setStop] = useState('');
  const [stopEnabled, setStopEnabled] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [date, setDate] = useState(getLocalDateValue());
  const [time, setTime] = useState('10:30');
  const [pickupPosition, setPickupPosition] = useState({ x: 0.32, y: 0.42 });
  const [dropPosition, setDropPosition] = useState({ x: 0.69, y: 0.62 });
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [theme, setTheme] = useState('light');
  const [panel, setPanel] = useState('home');
  const [bookingSummary, setBookingSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [savedAccount, setSavedAccount] = useState(() => loadSavedAccount(
    typeof window !== 'undefined' ? window.localStorage : null,
  ));

  const activeService = useMemo(() => {
    const category = serviceCategories.find((item) => item.id === activeCategory);
    if (!category) {
      throw new Error(`Unknown Portex service category: ${activeCategory}`);
    }
    return category;
  }, [activeCategory]);
  const vehicles = useMemo(() => getVehicles(activeCategory), [activeCategory]);

  function changeCategory(categoryId) {
    setActiveCategory(categoryId);
    setSelectedVehicle(getInitialVehicle(categoryId));
    setScheduled(categoryId === 'outstation');
    setStop('');
    setStopEnabled(false);
    setToast('');
  }

  function changePin(pin, position) {
    if (pin === 'pickup') {
      setPickupPosition(position);
      setPickup('Pinned pickup · Delhi NCR');
      return;
    }
    setDropPosition(position);
    setDrop('Pinned drop · Delhi NCR');
  }

  function swapLocations() {
    setPickup(drop);
    setDrop(pickup);
    setPickupPosition(dropPosition);
    setDropPosition(pickupPosition);
  }

  function handleBook() {
    setBookingSummary(null);
    try {
      const summary = buildBookingSummary({
        category: activeService,
        vehicle: selectedVehicle,
        pickup,
        drop,
        scheduled,
        date,
        time,
      });
      setBookingSummary(summary);
      setOrders((prev) => [
        { id: `${Date.now()}-${prev.length + 1}`, ...summary, status: 'active' },
        ...prev,
      ]);
      setToast(`${summary.vehicle} selected. Your ${summary.category.toLowerCase()} request is ready for the next step.`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to prepare this booking. Please review your details.');
    }
  }

  function handleSaveAccount(details) {
    const saved = saveAccountDetails(
      typeof window !== 'undefined' ? window.localStorage : null,
      details,
    );
    setSavedAccount(saved);
  }

  function updateOrderStatus(orderId, status) {
    setOrders((prev) => prev.map((order) => (
      order.id === orderId ? { ...order, status } : order
    )));
  }

  function navigate(nextPanel) {
    setPanel(nextPanel);
    if (nextPanel === 'orders' || nextPanel === 'blogs' || nextPanel === 'account') setModal(nextPanel);
    else setModal(null);
  }

  function openSchedule() {
    if (activeCategory !== 'outstation') changeCategory('outstation');
    setScheduled(true);
    document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const selectedPickupWindow = scheduled ? `${date} · ${time}` : 'Now';

  return (
    <div className={`app-shell theme-${theme}`}>
      <div className="ambient ambient--one" /><div className="ambient ambient--two" />
      <header className="topbar">
        <div className="topbar__inner">
          <BrandMark />
          <div className="topbar__location"><span className="topbar__location-icon"><Icon name="pin" size={16} /></span><span><small>You're booking in</small><strong>Delhi NCR <Icon name="chevron" size={13} /></strong></span></div>
          <nav className="topbar__nav" aria-label="Header navigation"><a href="#fleet">Our fleet</a><a href="#how-it-works">How it works</a><a href="#more">Business</a><button type="button" className="topbar__nav-button" onClick={() => navigate('blogs')}>Blogs</button></nav>
          <div className="topbar__actions">
            <button className="theme-toggle" type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} /></button>
            <button className="icon-button topbar__bell" type="button" aria-label="Notifications" onClick={() => setToast('You are all caught up. New booking updates will appear here.')}><Icon name="bell" size={18} /><span /></button>
            <button className="profile-button" type="button" onClick={() => navigate('account')}><span className="profile-button__avatar"><Icon name="user" size={15} /></span><span>{savedAccount ? savedAccount.fullName.split(' ')[0] : 'Sign in'}</span></button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <section className="hero-section">
          <div className="hero-copy">
            <div className="hero-kicker"><span className="hero-kicker__dot" /> EVERY MOVE, MADE SIMPLE</div>
            <h1>Move anything.<br /><span>Bike to truck.</span></h1>
            <p>Rides and on-demand logistics across Delhi NCR.<br className="desktop-break" /> One app, the right vehicle, wherever you're headed.</p>
            <div className="hero-trust"><span><Icon name="shield" size={15} /> Multiple fleet types</span><i /><span><Icon name="clock" size={15} /> On-demand & scheduled</span></div>
          </div>
          <div className="hero-side-card">
            <div className="hero-side-card__visual"><span className="orbit orbit--outer" /><span className="orbit orbit--inner" /><span className="hero-side-card__vehicle">🛵</span><span className="hero-side-card__spark">✦</span></div>
            <div className="hero-side-card__text"><span>YOUR CITY. YOUR CALL.</span><strong>From a quick ride<br />to a full truckload.</strong><small>One fleet. Four ways to move.</small></div>
          </div>
        </section>

        <section className="service-section" aria-labelledby="service-heading">
          <div className="section-heading section-heading--service"><div><p className="eyebrow">START WITH WHAT YOU NEED</p><h2 id="service-heading">How can we help you move?</h2></div><span className="service-section__note">Choose a service to see your fleet</span></div>
          <ServiceTabs activeCategory={activeCategory} onChange={changeCategory} />
        </section>

        <section className="booking-layout" id="booking-form">
          <BookingCard
            category={activeService}
            pickup={pickup}
            drop={drop}
            onPickupChange={setPickup}
            onDropChange={setDrop}
            onSwap={swapLocations}
            scheduled={scheduled}
            onScheduledChange={setScheduled}
            date={date}
            time={time}
            onDateChange={setDate}
            onTimeChange={setTime}
            stop={stop}
            stopEnabled={stopEnabled}
            onToggleStop={() => { setStopEnabled(!stopEnabled); setStop(''); }}
            onStopChange={setStop}
          />
          <RouteMap pickupPosition={pickupPosition} dropPosition={dropPosition} onMovePin={changePin} />
        </section>

        <section id="fleet" className="fleet-wrap">
          <FleetSection category={activeService} vehicles={vehicles} selectedVehicle={selectedVehicle} onSelectVehicle={setSelectedVehicle} />
          <div className="booking-bar surface-card">
            <div className="booking-bar__selection"><span className="booking-bar__emoji">{selectedVehicle.emoji}</span><div><small>YOUR SELECTION</small><strong>{selectedVehicle.name}</strong><span>{selectedPickupWindow}</span></div></div>
            <div className="booking-bar__note"><Icon name="shield" size={15} /> Final fare shown before you confirm</div>
            <button className="button button--primary booking-bar__button" onClick={handleBook} type="button">Continue <Icon name="arrow" size={17} /></button>
          </div>
          {toast ? (
            <div className="toast-message" role="status"><span className="toast-message__icon"><Icon name={bookingSummary ? 'check' : 'location'} size={16} /></span><div><strong>{bookingSummary ? 'Booking details ready' : 'A quick note'}</strong><span>{toast}</span>{bookingSummary ? <small>{bookingSummary.pickup} → {bookingSummary.drop} · {bookingSummary.pickupWindow}</small> : null}</div><button type="button" onClick={() => setToast('')} aria-label="Dismiss message"><Icon name="close" size={15} /></button></div>
          ) : null}
        </section>

        <section className="support-row" id="how-it-works">
          <DispatchCard />
          <div className="support-copy"><span className="support-copy__tag">SIMPLE FROM START TO FINISH</span><strong>Book in a few taps.</strong><span>Choose your service, share the route and pick the vehicle that works for you.</span></div>
        </section>

        <div className="lower-grid">
          <OfferCard />
          <div className="why-card surface-card"><p className="eyebrow">WHY PORTEX</p><h2>More than just a ride.</h2><div className="why-list"><span><i><Icon name="check" size={14} /></i> One fleet for people and parcels</span><span><i><Icon name="check" size={14} /></i> Flexible now or scheduled bookings</span><span><i><Icon name="check" size={14} /></i> Route details before you confirm</span></div><div className="why-card__footer"><span>Designed for the way your city moves</span><Icon name="route" size={23} /></div></div>
        </div>

        <section id="more"><MoreServices onSchedule={openSchedule} onBusiness={() => setModal('business')} /></section>
      </main>

      <footer className="footer"><BrandMark /><span>© 2026 Portex Mobility. Built to move your world.</span><div><a href="#fleet">Explore fleet</a><a href="#more">Business</a><a href="#more">Contact</a></div></footer>
      <BottomNav activePanel={panel} onNavigate={navigate} />
      <ModalContent
        modal={modal}
        orders={orders}
        onUpdateOrderStatus={updateOrderStatus}
        savedAccount={savedAccount}
        onSaveAccount={handleSaveAccount}
        onSelectCategory={changeCategory}
        onClose={() => { setModal(null); setPanel('home'); }}
      />
    </div>
  );
}
