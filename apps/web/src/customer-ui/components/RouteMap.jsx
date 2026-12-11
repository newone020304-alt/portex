'use client';

import dynamic from 'next/dynamic';
import Icon from './Icon.jsx';

const InteractiveMap = dynamic(() => import('../../components/InteractiveMap'), {
  ssr: false,
  loading: () => <div className="route-map-loading" role="status">Loading route map…</div>,
});

export default function RouteMap({
  pickup,
  drop,
  stop = null,
  activeTarget,
  setActiveTarget,
  onSelectLocation,
  onRouteCalculated,
  distanceKm,
  durationMin,
  isApproximate,
  theme = 'light',
  onDetectError,
}) {
  const hasRoute = Boolean(pickup.geocoded && drop.geocoded);
  return (
    <section className="map-card surface-card" aria-label="Interactive shipment route">
      <div className="map-card__topline">
        <div>
          <div className="eyebrow eyebrow--map">
            <Icon name="map" size={15} /> ROUTE PREVIEW
          </div>
          <h2>Delhi NCR &amp; intercity map</h2>
          <p>Search, auto-detect GPS, drag a pin, or tap the map to adjust your route.</p>
        </div>
        <div className="route-map-tabs" role="group" aria-label="Choose map location">
          <button
            type="button"
            className={activeTarget === 'pickup' ? 'is-active' : ''}
            onClick={() => setActiveTarget('pickup')}
          >
            Pickup
          </button>
          {stop !== null ? (
            <button
              type="button"
              className={activeTarget === 'stop' ? 'is-active' : ''}
              onClick={() => setActiveTarget('stop')}
            >
              Stop
            </button>
          ) : null}
          <button
            type="button"
            className={activeTarget === 'drop' ? 'is-active' : ''}
            onClick={() => setActiveTarget('drop')}
          >
            Delivery
          </button>
        </div>
      </div>

      <div className="map-viewport">
        <InteractiveMap
          pickup={pickup}
          drop={drop}
          stop={stop}
          activeTarget={activeTarget}
          setActiveTarget={setActiveTarget}
          onSelectLocation={onSelectLocation}
          onRouteCalculated={onRouteCalculated}
          theme={theme}
          height="100%"
          onDetectError={onDetectError}
        />
      </div>

      <div className="map-footer">
        <div className="map-footer__route">
          <span className="map-footer__line" />
          <div>
            <strong>
              {hasRoute ? `${distanceKm.toFixed(1)} km · ${durationMin} min${isApproximate ? ' approx.' : ''}` : 'Choose pickup and delivery'}
            </strong>
            <span>{hasRoute ? (isApproximate ? 'Approximate route estimate' : 'Turn-by-turn road route') : 'The route preview appears after both addresses are set.'}</span>
          </div>
        </div>
        <div className="map-footer__badge">
          <Icon name="location" size={14} /> {hasRoute ? (isApproximate ? 'Estimate' : 'Route ready') : 'No route yet'}
        </div>
      </div>
    </section>
  );
}
