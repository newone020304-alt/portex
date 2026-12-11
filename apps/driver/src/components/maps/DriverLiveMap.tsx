'use client';

import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import type { BookingSummary, DriverProfile } from '@/types/driver';
import 'mapbox-gl/dist/mapbox-gl.css';

interface Props {
  driver: DriverProfile;
  trip?: BookingSummary | null;
  gpsNotice?: string;
}

export function DriverLiveMap({ driver, trip, gpsNotice }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const marker = useRef<mapboxgl.Marker | null>(null);
  const coordinates = useRef<[number, number] | null>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const lat = Number(driver.currentLat);
  const lng = Number(driver.currentLng);
  const hasLocation = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  useEffect(() => {
    if (!host.current || !token || !hasLocation) return;
    mapboxgl.accessToken = token;
    const current: [number, number] = [lng, lat];
    coordinates.current = current;
    const instance = new mapboxgl.Map({
      container: host.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: current,
      zoom: 13,
      attributionControl: false,
      cooperativeGestures: true,
    });
    map.current = instance;
    const element = document.createElement('div');
    element.className = 'portex-driver-marker';
    element.setAttribute('aria-label', 'Live driver location');
    marker.current = new mapboxgl.Marker({ element, anchor: 'center' }).setLngLat(current).addTo(instance);
    instance.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
    return () => {
      marker.current?.remove();
      marker.current = null;
      instance.remove();
      map.current = null;
    };
  }, [hasLocation, token]);

  useEffect(() => {
    if (!map.current || !hasLocation) return;
    const next: [number, number] = [lng, lat];
    marker.current?.setLngLat(next);
    const previous = coordinates.current;
    if (previous && (Math.abs(previous[0] - next[0]) > 0.00005 || Math.abs(previous[1] - next[1]) > 0.00005)) {
      map.current.easeTo({ center: next, duration: 700, essential: false });
    }
    coordinates.current = next;
  }, [hasLocation, lat, lng]);

  if (!token) {
    return <div className="driver-map-empty">Map unavailable: configure the map token for the driver app.</div>;
  }

  return (
    <section className="driver-map-card" aria-label="Live driver map">
      <div className="driver-map-heading">
        <div><strong>{trip ? 'On this delivery' : 'Your live location'}</strong><span>{gpsNotice || (hasLocation ? 'GPS location sharing is active' : 'Waiting for a device GPS fix')}</span></div>
        <span className={`driver-map-live ${hasLocation ? 'is-live' : ''}`}><i />{hasLocation ? 'LIVE' : 'GPS'}</span>
      </div>
      {hasLocation ? <div className="driver-map-canvas" ref={host} /> : <div className="driver-map-empty">Go online with location access enabled to see your position on the map.</div>}
      {trip && <div className="driver-map-route"><span>{trip.pickupAddress}</span><span>{trip.dropAddress}</span></div>}
    </section>
  );
}
