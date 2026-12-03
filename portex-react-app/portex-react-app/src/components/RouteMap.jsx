import { useState } from 'react';
import Icon from './Icon.jsx';

const neighborhoodLabels = [
  { x: 95, y: 86, text: 'JANPATH' },
  { x: 305, y: 78, text: 'CONNAUGHT PLACE' },
  { x: 610, y: 105, text: 'KAROL BAGH' },
  { x: 115, y: 390, text: 'LODHI GARDEN' },
  { x: 365, y: 420, text: 'NEW DELHI' },
  { x: 650, y: 360, text: 'PRAGATI MAIDAN' },
];

const roadPaths = [
  'M-20 115 C120 155 220 105 350 150 S610 200 830 105',
  'M-40 235 C130 210 245 260 390 235 S620 245 850 205',
  'M-20 340 C130 300 235 350 390 315 S620 300 850 365',
  'M115 -20 C150 100 95 210 150 330 S180 430 145 540',
  'M300 -20 C275 95 350 170 320 290 S315 435 370 540',
  'M520 -20 C480 110 555 210 510 325 S540 445 505 540',
  'M710 -20 C650 100 730 210 675 330 S700 455 760 540',
  'M-10 35 C145 120 225 20 375 90 S620 135 820 55',
  'M-10 445 C150 375 245 450 400 405 S645 405 820 470',
  'M70 -20 C250 75 430 55 590 5 S755 0 830 25',
];

const minorRoads = [
  'M-10 180 L820 275',
  'M-10 290 L820 150',
  'M225 -10 L245 520',
  'M435 -10 L410 520',
  'M610 -10 L590 520',
  'M40 500 C160 410 265 500 360 460 S650 450 800 510',
];

function toSvgPoint(point) {
  return { x: point.x * 8, y: point.y * 5 };
}

export default function RouteMap({ pickupPosition, dropPosition, onMovePin }) {
  const [draggingPin, setDraggingPin] = useState(null);
  const [mapMode, setMapMode] = useState('route');

  function getPosition(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0.06, Math.min(0.94, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0.1, Math.min(0.9, (event.clientY - bounds.top) / bounds.height)),
    };
  }

  function handlePointerMove(event) {
    if (!draggingPin) return;
    onMovePin(draggingPin, getPosition(event));
  }

  function handleMapClick(event) {
    if (event.target.closest('[data-map-pin="true"]')) return;
    onMovePin('drop', getPosition(event));
  }

  const start = toSvgPoint(pickupPosition);
  const end = toSvgPoint(dropPosition);
  const route = `M ${start.x} ${start.y} C ${start.x + 95} ${start.y - 70}, ${end.x - 95} ${end.y + 72}, ${end.x} ${end.y}`;

  return (
    <section className="map-card surface-card" aria-label="Interactive route map">
      <div className="map-card__topline">
        <div>
          <div className="eyebrow eyebrow--map"><Icon name="map" size={15} /> ROUTE PREVIEW</div>
          <h2>Delhi NCR map</h2>
          <p>Drag either pin or tap the map to adjust your drop.</p>
        </div>
        <div className="map-mode-toggle" role="group" aria-label="Map view">
          <button className={mapMode === 'route' ? 'is-active' : ''} onClick={() => setMapMode('route')} type="button">Route</button>
          <button className={mapMode === 'area' ? 'is-active' : ''} onClick={() => setMapMode('area')} type="button">Area</button>
        </div>
      </div>

      <div className={`map-viewport ${mapMode === 'area' ? 'map-viewport--area' : ''}`}>
        <svg
          className="route-map-svg"
          viewBox="0 0 800 500"
          preserveAspectRatio="none"
          role="img"
          aria-label="Stylized Delhi NCR street map with an editable pickup and drop route"
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingPin(null)}
          onPointerLeave={() => setDraggingPin(null)}
          onClick={handleMapClick}
        >
          <defs>
            <pattern id="map-grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(148,163,184,.12)" strokeWidth="1" />
            </pattern>
            <linearGradient id="route-gradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#887aff" />
              <stop offset="100%" stopColor="#5148eb" />
            </linearGradient>
            <filter id="route-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="7" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <rect width="800" height="500" fill="var(--map-base)" />
          <rect width="800" height="500" fill="url(#map-grid)" />

          <path d="M 40 20 C 100 75 150 35 210 80 S 300 112 342 80 L 380 22 L 500 5 L 550 70 L 515 130 L 410 150 L 360 112 L 250 135 L 180 110 L 85 150Z" fill="var(--map-park)" opacity=".9" />
          <path d="M 40 345 C 110 300 150 355 210 340 S 300 320 340 365 L 320 490 L 75 490Z" fill="var(--map-park)" opacity=".92" />
          <path d="M 570 315 C 635 285 710 310 775 280 L 800 500 L 565 500 C 600 435 550 390 570 315Z" fill="var(--map-park)" opacity=".82" />
          <path d="M 700 -10 C 680 72 735 105 690 180 S 730 260 700 335" fill="none" stroke="var(--map-water)" strokeWidth="18" opacity=".72" />
          <path d="M 700 -10 C 680 72 735 105 690 180 S 730 260 700 335" fill="none" stroke="var(--map-water-edge)" strokeWidth="2" opacity=".9" />

          {roadPaths.map((path) => <path key={path} d={path} className="map-road map-road--major" />)}
          {minorRoads.map((path) => <path key={path} d={path} className="map-road map-road--minor" />)}
          <path d="M-20 255 C130 235 185 250 265 246 S450 240 560 255 S720 220 825 218" className="map-road map-road--arterial" />
          <path d="M90 -10 C200 95 285 135 350 210 S510 325 760 420" className="map-road map-road--arterial" />

          {neighborhoodLabels.map((label) => (
            <text key={label.text} x={label.x} y={label.y} className="map-neighborhood">{label.text}</text>
          ))}
          <text x="395" y="250" className="map-city-label">NEW DELHI</text>
          <text x="395" y="273" className="map-city-sub">NATIONAL CAPITAL REGION</text>
          <text x="50" y="285" className="map-landmark">LODI COLONY</text>
          <text x="605" y="225" className="map-landmark">ITO</text>

          <path d={route} fill="none" stroke="#aaa2ff" strokeWidth="13" opacity=".24" filter="url(#route-glow)" />
          <path d={route} fill="none" stroke="url(#route-gradient)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 0" />
          <path d={route} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.7" strokeLinecap="round" strokeDasharray="5 10" />

          {[
            { type: 'pickup', point: start },
            { type: 'drop', point: end },
          ].map(({ type, point }) => (
            <g
              key={type}
              data-map-pin="true"
              className={`map-pin map-pin--${type}`}
              transform={`translate(${point.x} ${point.y})`}
              onPointerDown={(event) => {
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                setDraggingPin(type);
              }}
              onClick={(event) => event.stopPropagation()}
            >
              <circle r="25" className="map-pin__halo" />
              <circle r="14" className="map-pin__circle" />
              <circle r="5" className="map-pin__center" />
            </g>
          ))}
        </svg>
        <div className="map-chip map-chip--pickup"><span className="map-chip__dot map-chip__dot--pickup" /> Pickup</div>
        <div className="map-chip map-chip--drop"><span className="map-chip__dot map-chip__dot--drop" /> Drop</div>
        <div className="map-attribution">ILLUSTRATIVE ROUTE PREVIEW · DELHI NCR</div>
        <div className="map-zoom" aria-label="Map controls">
          <button type="button" aria-label="Zoom in" onClick={(event) => event.currentTarget.closest('.map-viewport').classList.toggle('map-viewport--zoomed')}><span>+</span></button>
          <button type="button" aria-label="Zoom out" onClick={(event) => event.currentTarget.closest('.map-viewport').classList.remove('map-viewport--zoomed')}><span>−</span></button>
        </div>
      </div>

      <div className="map-footer">
        <div className="map-footer__route"><span className="map-footer__line" /><div><strong>Route is ready to refine</strong><span>Move a pin to update your route preview</span></div></div>
        <div className="map-footer__badge"><Icon name="location" size={14} /> GPS ready</div>
      </div>
    </section>
  );
}
