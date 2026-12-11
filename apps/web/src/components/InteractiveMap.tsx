'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  Plus,
  Minus,
  Crosshair,
  MapPin,
  Search,
  Loader2,
  X,
  LocateFixed,
} from 'lucide-react';
import { calculateHaversineDistance } from '@/lib/pricing';
import {
  detectCurrentLocation,
  reverseGeocodeCoords,
  searchAddresses,
} from '@/customer-ui/lib/geocode';

export interface LocationPoint {
  address: string;
  lat: number;
  lng: number;
  geocoded?: boolean;
  name?: string;
  shortName?: string;
}

interface InteractiveMapProps {
  pickup: LocationPoint;
  drop: LocationPoint;
  stop?: LocationPoint | null;
  onSelectLocation: (target: 'pickup' | 'drop' | 'stop', loc: LocationPoint) => void;
  activeTarget: 'pickup' | 'drop' | 'stop';
  setActiveTarget: (target: 'pickup' | 'drop' | 'stop') => void;
  height?: string;
  theme?: 'light' | 'dark';
  onRouteCalculated?: (distanceKm: number, durationMin: number, isApproximate: boolean) => void;
  onDetectError?: (message: string) => void;
}

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

const OSM_FALLBACK_STYLE: mapboxgl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function getMapStyle(theme: 'light' | 'dark') {
  if (!MAPBOX_TOKEN) return OSM_FALLBACK_STYLE;
  return theme === 'dark'
    ? 'mapbox://styles/mapbox/dark-v11'
    : 'mapbox://styles/mapbox/streets-v12';
}

export default function InteractiveMap({
  pickup,
  drop,
  stop = null,
  onSelectLocation,
  activeTarget,
  height = '100%',
  theme = 'light',
  onRouteCalculated,
  onDetectError,
}: InteractiveMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const pickupMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const dropMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const stopMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const userLocationMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const routeFetchSeqRef = useRef(0);
  const searchSeqRef = useRef(0);
  const usedFallbackStyleRef = useRef(false);
  const lastGeoJsonRef = useRef<GeoJSON.Feature<GeoJSON.LineString> | null>(null);
  const lastRouteMetricsRef = useRef<{ distanceKm: number; durationMin: number; isApproximate: boolean } | null>(null);
  const isMountedRef = useRef(true);
  const prevThemeRef = useRef(theme);

  // Refs for latest callbacks/targets inside map event handlers
  const activeTargetRef = useRef(activeTarget);
  const onSelectLocationRef = useRef(onSelectLocation);
  const onRouteCalculatedRef = useRef(onRouteCalculated);
  const onDetectErrorRef = useRef(onDetectError);
  const coordsRef = useRef({ pickup, drop, stop });
  useEffect(() => {
    activeTargetRef.current = activeTarget;
  }, [activeTarget]);
  useEffect(() => {
    onSelectLocationRef.current = onSelectLocation;
  }, [onSelectLocation]);
  useEffect(() => {
    onRouteCalculatedRef.current = onRouteCalculated;
  }, [onRouteCalculated]);
  useEffect(() => {
    onDetectErrorRef.current = onDetectError;
  }, [onDetectError]);
  useEffect(() => {
    coordsRef.current = { pickup, drop, stop };
  }, [pickup, drop, stop]);

  const emitRouteCalculated = useCallback(
    (distanceKm: number, durationMin: number, isApproximate: boolean) => {
      const prev = lastRouteMetricsRef.current;
      if (
        prev &&
        prev.distanceKm === distanceKm &&
        prev.durationMin === durationMin &&
        prev.isApproximate === isApproximate
      ) {
        return;
      }
      lastRouteMetricsRef.current = { distanceKm, durationMin, isApproximate };
      onRouteCalculatedRef.current?.(distanceKm, durationMin, isApproximate);
    },
    [],
  );

  // Search & GPS states
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<LocationPoint[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState('');

  const upsertRouteLayers = useCallback((map: mapboxgl.Map, geojson: GeoJSON.Feature<GeoJSON.LineString>) => {
    if (!map.isStyleLoaded()) return;
    const source = map.getSource('route-line-source') as mapboxgl.GeoJSONSource | undefined;
    if (source) {
      source.setData(geojson);
      return;
    }

    map.addSource('route-line-source', {
      type: 'geojson',
      data: geojson,
    });

    // Soft outer glow
    map.addLayer({
      id: 'route-line-glow',
      type: 'line',
      source: 'route-line-source',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#818cf8',
        'line-width': 12,
        'line-opacity': 0.24,
        'line-blur': 4,
      },
    });

    // Contrast road casing
    map.addLayer({
      id: 'route-line-casing',
      type: 'line',
      source: 'route-line-source',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#1e1b4b',
        'line-width': 7,
        'line-opacity': 0.32,
      },
    });

    // Primary vibrant street route line
    map.addLayer({
      id: 'route-line-layer',
      type: 'line',
      source: 'route-line-source',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#5057e5',
        'line-width': 4.5,
      },
    });
  }, []);

  // Update Route Polyline Layer with Real Turn-by-Turn Road/Street Network
  const updateRouteLine = useCallback(
    async (
      map: mapboxgl.Map,
      pLat: number,
      pLng: number,
      dLat: number,
      dLng: number,
      sPoint: LocationPoint | null
    ) => {
      const currentSeq = ++routeFetchSeqRef.current;
      let coordinates: [number, number][] = [];
      let roadDistKm = 0;
      let roadDurMin = 0;

      const waypointStr = sPoint
        ? `${pLng},${pLat};${sPoint.lng},${sPoint.lat};${dLng},${dLat}`
        : `${pLng},${pLat};${dLng},${dLat}`;

      // 1. Mapbox Driving Directions API
      if (MAPBOX_TOKEN) {
        try {
          const mapboxDirUrl = `https://api.mapbox.com/directions/v5/mapbox/driving/${waypointStr}?geometries=geojson&overview=full&access_token=${MAPBOX_TOKEN}`;
          const res = await fetch(mapboxDirUrl);
          if (res.ok) {
            const data = await res.json();
            if (data.routes?.[0]?.geometry?.coordinates?.length > 0) {
              coordinates = data.routes[0].geometry.coordinates;
              roadDistKm = parseFloat((data.routes[0].distance / 1000).toFixed(1));
              roadDurMin = Math.max(1, Math.round(data.routes[0].duration / 60));
            }
          }
        } catch (err) {
          console.warn('Mapbox Directions API fallback to OSRM:', err);
        }
      }

      // 2. Open Source Routing Machine (OSRM) Fallback
      const isApproximate = coordinates.length === 0;
      if (isApproximate) {
        try {
          const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${waypointStr}?overview=full&geometries=geojson`;
          const res = await fetch(osrmUrl);
          if (res.ok) {
            const data = await res.json();
            if (data.routes?.[0]?.geometry?.coordinates?.length > 0) {
              coordinates = data.routes[0].geometry.coordinates;
              roadDistKm = parseFloat((data.routes[0].distance / 1000).toFixed(1));
              roadDurMin = Math.max(1, Math.round(data.routes[0].duration / 60));
            }
          }
        } catch (err) {
          console.warn('OSRM routing fallback:', err);
        }
      }

      if (currentSeq !== routeFetchSeqRef.current) return;

      // 3. Fallback direct connection if completely offline
      if (coordinates.length === 0) {
        coordinates = sPoint
          ? [
            [pLng, pLat],
            [sPoint.lng, sPoint.lat],
            [dLng, dLat],
          ]
          : [
            [pLng, pLat],
            [dLng, dLat],
          ];
        const straightLineKm = sPoint
          ? calculateHaversineDistance(pLat, pLng, sPoint.lat, sPoint.lng) +
          calculateHaversineDistance(sPoint.lat, sPoint.lng, dLat, dLng)
          : calculateHaversineDistance(pLat, pLng, dLat, dLng);
        roadDistKm = Math.round(straightLineKm * 1.38 * 10) / 10;
        roadDurMin = Math.max(1, Math.round(roadDistKm * 2.8));
      }

      if (roadDistKm > 0) {
        emitRouteCalculated(roadDistKm, roadDurMin, isApproximate);
      }

      if (!isMountedRef.current || mapRef.current !== map) return;

      const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates,
        },
      };

      lastGeoJsonRef.current = geojson;
      upsertRouteLayers(map, geojson);
    },
    [emitRouteCalculated, upsertRouteLayers]
  );

  // Recenter and Fit Bounds helper
  const fitRouteBounds = useCallback(
    (p: LocationPoint, d: LocationPoint, s: LocationPoint | null, duration = 650) => {
      const map = mapRef.current;
      if (!map) return;
      const hasPickup = Boolean(p.geocoded);
      const hasDrop = Boolean(d.geocoded);
      if (!hasPickup && !hasDrop) {
        map.easeTo({ center: [77.209, 28.6139], zoom: 10, duration });
        return;
      }
      if (hasPickup !== hasDrop) {
        const point = hasPickup ? p : d;
        map.easeTo({ center: [point.lng, point.lat], zoom: 13, duration });
        return;
      }
      const bounds = new mapboxgl.LngLatBounds();
      bounds.extend([p.lng, p.lat]);
      bounds.extend([d.lng, d.lat]);
      if (s) bounds.extend([s.lng, s.lat]);
      map.fitBounds(bounds, {
        padding: { top: 76, bottom: 52, left: 48, right: 56 },
        maxZoom: 14.5,
        duration,
      });
    },
    []
  );

  const handleRecenter = useCallback(() => {
    fitRouteBounds(pickup, drop, stop, 750);
  }, [fitRouteBounds, pickup, drop, stop]);

  // GPS Auto-Detect handler directly on the map
  const handleMapAutoDetect = useCallback(async () => {
    if (isDetectingGps) return;
    setIsDetectingGps(true);
    setGpsStatusMessage('');
    try {
      const detected = await detectCurrentLocation();
      const target = activeTargetRef.current === 'drop' ? 'drop' : 'pickup';
      onSelectLocationRef.current(target, detected);

      const map = mapRef.current;
      if (map) {
        // Show crisp blue pulse dot at user's actual GPS coords
        if (!userLocationMarkerRef.current) {
          const dotEl = document.createElement('div');
          dotEl.innerHTML = `
            <div style="position: relative; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center;">
              <div style="position: absolute; inset: -6px; border-radius: 50%; background: rgba(59, 130, 246, 0.25);"></div>
              <div style="width: 12px; height: 12px; border-radius: 50%; background: #2563eb; border: 2.5px solid white; box-shadow: 0 2px 6px rgba(37,99,235,0.5);"></div>
            </div>
          `;
          userLocationMarkerRef.current = new mapboxgl.Marker({ element: dotEl })
            .setLngLat([detected.lng, detected.lat])
            .addTo(map);
        } else {
          userLocationMarkerRef.current.setLngLat([detected.lng, detected.lat]);
        }

        map.flyTo({
          center: [detected.lng, detected.lat],
          zoom: 14.8,
          speed: 1.4,
        });
      }
      setGpsStatusMessage(`Detected ${target}: ${detected.shortName}`);
      window.setTimeout(() => setGpsStatusMessage(''), 3500);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to detect your location.';
      setGpsStatusMessage(msg);
      onDetectErrorRef.current?.(msg);
      window.setTimeout(() => setGpsStatusMessage(''), 5000);
    } finally {
      setIsDetectingGps(false);
    }
  }, [isDetectingGps]);

  // Initialize WebGL GPU-Accelerated Mapbox Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapRef.current) return;
    isMountedRef.current = true;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    try {
      (mapboxgl as any).config.EVENTS_URL = null;
      if (typeof (mapboxgl as any).setTelemetryEnabled === 'function') {
        (mapboxgl as any).setTelemetryEnabled(false);
      }
    } catch {
      // ignore
    }

    const initialCenter: [number, number] = pickup.geocoded && drop.geocoded
      ? [(pickup.lng + drop.lng) / 2, (pickup.lat + drop.lat) / 2]
      : pickup.geocoded
        ? [pickup.lng, pickup.lat]
        : drop.geocoded
          ? [drop.lng, drop.lat]
          : [77.209, 28.6139];

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: getMapStyle(theme),
      center: initialCenter,
      zoom: 12,
      pitch: 0,
      projection: 'mercator',
      attributionControl: true,
      renderWorldCopies: false,
      trackResize: true,
      fadeDuration: 0,
    });

    mapRef.current = map;

    map.on('error', (event) => {
      const status = (event as any)?.error?.status;
      const shouldFallback = status === 401 || status === 403 || !map.isStyleLoaded();
      if (shouldFallback && !usedFallbackStyleRef.current && mapRef.current) {
        usedFallbackStyleRef.current = true;
        mapRef.current.setStyle(OSM_FALLBACK_STYLE);
      }
    });

    // Create Pickup DOM Marker (Draggable)
    const pickupEl = document.createElement('div');
    pickupEl.className = 'cursor-grab active:cursor-grabbing group flex flex-col items-center select-none';
    pickupEl.innerHTML = `
      <div style="background: linear-gradient(135deg, #6366f1, #4f46e5); color: white; padding: 3px 8px; border-radius: 9999px; font-size: 10px; font-weight: 800; letter-spacing: 0.02em; box-shadow: 0 4px 12px rgba(79,70,229,0.42); margin-bottom: 4px; white-space: nowrap; border: 1.5px solid rgba(255,255,255,0.85);">
        Pickup
      </div>
      <div style="width: 28px; height: 28px; border-radius: 50%; background: #4f46e5; border: 3px solid white; box-shadow: 0 6px 16px rgba(15,23,42,0.28); display: flex; align-items: center; justify-content: center;">
        <div style="width: 9px; height: 9px; border-radius: 50%; background: white;"></div>
      </div>
    `;

    const pickupMarker = new mapboxgl.Marker({
      element: pickupEl,
      draggable: true,
      anchor: 'bottom',
    })
      .setLngLat([pickup.lng, pickup.lat]);
    if (pickup.geocoded) pickupMarker.addTo(map);
    pickupMarkerRef.current = pickupMarker;

    // Create Drop DOM Marker (Draggable, clean vector SVG pin)
    const dropEl = document.createElement('div');
    dropEl.className = 'cursor-grab active:cursor-grabbing group flex flex-col items-center select-none';
    dropEl.innerHTML = `
      <div style="background: linear-gradient(135deg, #f43f5e, #e11d48); color: white; padding: 3px 8px; border-radius: 9999px; font-size: 10px; font-weight: 800; letter-spacing: 0.02em; box-shadow: 0 4px 12px rgba(225,29,72,0.42); margin-bottom: 4px; white-space: nowrap; border: 1.5px solid rgba(255,255,255,0.85);">
        Delivery
      </div>
      <div style="width: 28px; height: 28px; border-radius: 50%; background: #e11d48; border: 3px solid white; box-shadow: 0 6px 16px rgba(15,23,42,0.28); display: flex; align-items: center; justify-content: center;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      </div>
    `;

    const dropMarker = new mapboxgl.Marker({
      element: dropEl,
      draggable: true,
      anchor: 'bottom',
    })
      .setLngLat([drop.lng, drop.lat]);
    if (drop.geocoded) dropMarker.addTo(map);
    dropMarkerRef.current = dropMarker;

    pickupMarker.on('dragend', async () => {
      const lngLat = pickupMarker.getLngLat();
      setIsReverseGeocoding(true);
      const resolved = await reverseGeocodeCoords(lngLat.lat, lngLat.lng);
      setIsReverseGeocoding(false);
      onSelectLocationRef.current('pickup', resolved);
    });

    dropMarker.on('dragend', async () => {
      const lngLat = dropMarker.getLngLat();
      setIsReverseGeocoding(true);
      const resolved = await reverseGeocodeCoords(lngLat.lat, lngLat.lng);
      setIsReverseGeocoding(false);
      onSelectLocationRef.current('drop', resolved);
    });

    // Click anywhere on map to reposition Active Target Pin
    map.on('click', async (e) => {
      const { lng, lat } = e.lngLat;
      setIsReverseGeocoding(true);
      const resolved = await reverseGeocodeCoords(lat, lng);
      setIsReverseGeocoding(false);
      onSelectLocationRef.current(activeTargetRef.current, resolved);
    });

    map.on('load', () => {
      if (!isMountedRef.current || mapRef.current !== map) return;
      const latest = coordsRef.current;
      if (latest.pickup.geocoded && latest.drop.geocoded) {
        updateRouteLine(
          map,
          latest.pickup.lat,
          latest.pickup.lng,
          latest.drop.lat,
          latest.drop.lng,
          latest.stop?.geocoded ? latest.stop : null
        );
      }
      fitRouteBounds(latest.pickup, latest.drop, latest.stop || null, 0);
    });

    map.on('style.load', () => {
      if (!isMountedRef.current || mapRef.current !== map) return;
      if (lastGeoJsonRef.current) {
        upsertRouteLayers(map, lastGeoJsonRef.current);
      }
    });

    return () => {
      isMountedRef.current = false;
      mapRef.current = null;
      try {
        map.remove();
      } catch {
        // ignore cleanup race during Fast Refresh
      }
    };
  }, []);

  // Sync map style only when Light / Dark theme actually toggles after mount
  useEffect(() => {
    if (prevThemeRef.current === theme) return;
    prevThemeRef.current = theme;
    const map = mapRef.current;
    if (!map || !isMountedRef.current || usedFallbackStyleRef.current) return;
    try {
      map.setStyle(getMapStyle(theme));
    } catch {
      // ignore style swap while initializing
    }
  }, [theme]);

  // Sync Markers, Route Line, and Camera Bounds when coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickupMarkerRef.current) {
      pickupMarkerRef.current.setLngLat([pickup.lng, pickup.lat]);
      if (pickup.geocoded && !pickupMarkerRef.current.getElement().isConnected) pickupMarkerRef.current.addTo(map);
      if (!pickup.geocoded && pickupMarkerRef.current.getElement().isConnected) pickupMarkerRef.current.remove();
    }
    if (dropMarkerRef.current) {
      dropMarkerRef.current.setLngLat([drop.lng, drop.lat]);
      if (drop.geocoded && !dropMarkerRef.current.getElement().isConnected) dropMarkerRef.current.addTo(map);
      if (!drop.geocoded && dropMarkerRef.current.getElement().isConnected) dropMarkerRef.current.remove();
    }

    // Optional Stop marker
    if (stop) {
      if (!stopMarkerRef.current) {
        const stopEl = document.createElement('div');
        stopEl.className = 'cursor-grab active:cursor-grabbing flex flex-col items-center select-none';
        stopEl.innerHTML = `
          <div style="background: #d97706; color: white; padding: 2px 7px; border-radius: 9999px; font-size: 10px; font-weight: 800; box-shadow: 0 4px 10px rgba(217,119,6,0.38); margin-bottom: 3px; white-space: nowrap; border: 1.5px solid rgba(255,255,255,0.85);">
            Stop
          </div>
          <div style="width: 24px; height: 24px; border-radius: 50%; background: #f59e0b; border: 2.5px solid white; box-shadow: 0 5px 12px rgba(0,0,0,0.22); display: flex; align-items: center; justify-content: center;">
            <div style="width: 8px; height: 8px; border-radius: 50%; background: white;"></div>
          </div>
        `;
        const stopMarker = new mapboxgl.Marker({
          element: stopEl,
          draggable: true,
          anchor: 'bottom',
        })
          .setLngLat([stop.lng, stop.lat])
          .addTo(map);
        stopMarker.on('dragend', async () => {
          const lngLat = stopMarker.getLngLat();
          setIsReverseGeocoding(true);
          const resolved = await reverseGeocodeCoords(lngLat.lat, lngLat.lng);
          setIsReverseGeocoding(false);
          onSelectLocationRef.current('stop', resolved);
        });
        stopMarkerRef.current = stopMarker;
      } else {
        stopMarkerRef.current.setLngLat([stop.lng, stop.lat]);
      }
    } else if (stopMarkerRef.current) {
      stopMarkerRef.current.remove();
      stopMarkerRef.current = null;
    }

    if (map.isStyleLoaded()) {
      if (pickup.geocoded && drop.geocoded) {
        updateRouteLine(map, pickup.lat, pickup.lng, drop.lat, drop.lng, stop?.geocoded ? stop : null);
      } else {
        routeFetchSeqRef.current += 1;
        lastGeoJsonRef.current = null;
        const source = map.getSource('route-line-source') as mapboxgl.GeoJSONSource | undefined;
        source?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } });
        emitRouteCalculated(0, 0, true);
      }
    }
    fitRouteBounds(pickup, drop, stop, 650);
  }, [pickup.lat, pickup.lng, pickup.geocoded, drop.lat, drop.lng, drop.geocoded, stop?.lat, stop?.lng, stop, updateRouteLine, fitRouteBounds, emitRouteCalculated]);

  // Address Search Autocomplete inside map overlay
  useEffect(() => {
    const searchSequence = ++searchSeqRef.current;
    if (!searchQuery.trim() || searchQuery.length < 3) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchAddresses(searchQuery, 5);
        if (searchSequence === searchSeqRef.current) {
          setSearchResults(results);
          setIsSearching(false);
          setShowSearchResults(true);
        }
      } catch {
        if (searchSequence === searchSeqRef.current) {
          setIsSearching(false);
        }
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const targetLabel =
    activeTarget === 'pickup' ? 'Pickup' : activeTarget === 'stop' ? 'Stop' : 'Delivery';

  return (
    <div
      className="relative w-full h-full rounded-[18px] overflow-hidden select-none bg-slate-100"
      style={{ minHeight: height === '100%' ? '410px' : height }}
    >
      {/* ─── Search Bar Overlay ────────────────────────────────────── */}
      <div className="absolute top-3 left-3 right-3 z-30">
        <div className="relative flex items-center bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-200/90 px-3 py-2 gap-2">
          <Search className="w-4 h-4 text-[#5057e5] flex-shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${targetLabel} location in India...`}
            className="w-full text-xs font-semibold text-slate-800 placeholder-slate-400 bg-transparent focus:outline-none"
          />
          {isSearching && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5057e5] flex-shrink-0" />}
          {searchQuery && !isSearching && (
            <button
              type="button"
              aria-label="Clear location search"
              onClick={() => {
                setSearchQuery('');
                setSearchResults([]);
                setShowSearchResults(false);
              }}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleMapAutoDetect()}
            disabled={isDetectingGps}
            title={`Auto-detect current ${targetLabel} location`}
            aria-label={`Auto-detect current ${targetLabel} location`}
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#5057e5] text-[10.5px] font-bold flex-shrink-0 transition"
          >
            {isDetectingGps ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <LocateFixed className="w-3 h-3" />
            )}
            <span>{isDetectingGps ? 'Locating' : 'Detect'}</span>
          </button>
        </div>

        {/* Autocomplete Dropdown */}
        {showSearchResults && searchResults.length > 0 && (
          <div className="mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-100 max-h-48 overflow-y-auto p-1.5 space-y-1">
            {searchResults.map((result) => (
              <button
                type="button"
                key={`${result.lng},${result.lat}`}
                onClick={() => {
                  onSelectLocationRef.current(activeTargetRef.current, result);
                  setSearchQuery('');
                  setShowSearchResults(false);
                }}
                className="w-full text-left p-2 rounded-xl hover:bg-indigo-50/70 transition flex items-start gap-2"
              >
                <MapPin className="w-3.5 h-3.5 text-[#5057e5] mt-0.5 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{result.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">{result.address}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Mapbox Vector Street Map */}
      <div
        ref={mapContainerRef}
        style={{ height: height === '100%' ? '100%' : height, minHeight: height === '100%' ? '410px' : height }}
        className="w-full overflow-hidden relative cursor-grab active:cursor-grabbing"
      />

      {/* Reverse Geocoding / GPS Status Pill */}
      {(isReverseGeocoding || isDetectingGps || gpsStatusMessage) && (
        <div className="absolute bottom-3 left-3 z-20 max-w-[260px] pointer-events-none">
          <div className="bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-md border border-slate-200/80 flex items-center gap-2 text-[11px] font-bold text-slate-800">
            {(isReverseGeocoding || isDetectingGps) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5057e5] flex-shrink-0" />
            )}
            <span className="truncate">
              {isDetectingGps
                ? 'Detecting your GPS location…'
                : isReverseGeocoding
                  ? 'Resolving street address…'
                  : gpsStatusMessage}
            </span>
          </div>
        </div>
      )}

      {/* ─── Map Controls (GPS Auto-Detect, Zoom, Recenter) ────────── */}
      <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => void handleMapAutoDetect()}
          disabled={isDetectingGps}
          aria-label="Detect my current location"
          className="w-8 h-8 rounded-xl bg-white/95 backdrop-blur-sm shadow-md border border-slate-200 text-[#5057e5] flex items-center justify-center hover:bg-indigo-50 transition tap-scale"
          title="Auto-detect Current Location"
        >
          {isDetectingGps ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LocateFixed className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn({ duration: 300 })}
          aria-label="Zoom in"
          className="w-8 h-8 rounded-xl bg-white/95 backdrop-blur-sm shadow-md border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-50 transition tap-scale"
          title="Zoom In"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut({ duration: 300 })}
          aria-label="Zoom out"
          className="w-8 h-8 rounded-xl bg-white/95 backdrop-blur-sm shadow-md border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-50 transition tap-scale"
          title="Zoom Out"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Fit the route in the map"
          className="w-8 h-8 rounded-xl bg-white/95 backdrop-blur-sm shadow-md border border-slate-200 text-[#5057e5] flex items-center justify-center hover:bg-slate-50 transition tap-scale"
          title="Fit Route Bounds"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
