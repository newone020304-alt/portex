const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

export async function searchAddresses(query, limit = 5) {
  const address = String(query ?? '').trim();
  if (address.length < 3) return [];
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);
  try {
    if (MAPBOX_TOKEN) {
      try {
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?country=in&proximity=77.2177,28.6304&limit=${limit}&access_token=${MAPBOX_TOKEN}`;
        const response = await fetch(url, { signal: controller.signal });
        const data = response.ok ? await response.json() : null;
        if (Array.isArray(data?.features) && data.features.length > 0) {
          return data.features.map((feature) => ({
            address: feature.place_name,
            shortName: feature.place_name.split(',').slice(0, 2).join(', '),
            name: feature.text || feature.place_name.split(',')[0],
            lng: feature.center[0],
            lat: feature.center[1],
            geocoded: true,
          }));
        }
      } catch (error) {
        if (controller.signal.aborted) throw error;
      }
    }

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=${limit}&q=${encodeURIComponent(address)}`;
    const response = await fetch(url, { headers: { 'Accept-Language': 'en' }, signal: controller.signal });
    if (!response.ok) return [];
    const results = await response.json();
    if (!Array.isArray(results)) return [];
    return results.map((result) => ({
      address: result.display_name,
      shortName: result.display_name.split(',').slice(0, 2).join(', '),
      name: result.name || result.display_name.split(',')[0],
      lat: Number(result.lat),
      lng: Number(result.lon),
      geocoded: true,
    }));
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function geocodeAddress(query) {
  const results = await searchAddresses(query, 1);
  return results[0] || null;
}

export async function reverseGeocodeCoords(lat, lng) {
  // 1. Try Mapbox Geocoding first (fast and reliable in India/Delhi NCR)
  if (MAPBOX_TOKEN) {
    try {
      const res = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?limit=1&access_token=${MAPBOX_TOKEN}`
      );
      if (res.ok) {
        const data = await res.json();
        const feat = data.features?.[0];
        if (feat?.place_name) {
          const shortParts = feat.place_name.split(',').slice(0, 3).join(', ').trim();
          return {
            address: shortParts,
            shortName: feat.place_name.split(',').slice(0, 2).join(', ').trim(),
            name: feat.text || shortParts.split(',')[0].trim(),
            lat,
            lng,
            geocoded: true,
          };
        }
      }
    } catch (e) {
      console.warn('Mapbox reverse geocode failed, trying Nominatim:', e);
    }
  }

  // 2. Fallback to OpenStreetMap Nominatim
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      { headers: { 'Accept-Language': 'en' } }
    );
    if (res.ok) {
      const data = await res.json();
      if (data.display_name) {
        const shortParts = data.display_name.split(',').slice(0, 3).join(', ').trim();
        return {
          address: shortParts,
          shortName: data.display_name.split(',').slice(0, 2).join(', ').trim(),
          name: data.name || shortParts.split(',')[0].trim(),
          lat,
          lng,
          geocoded: true,
        };
      }
    }
  } catch (e) {
    console.warn('Nominatim reverse geocode error:', e);
  }

  const fallback = `Pinned Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  return {
    address: fallback,
    shortName: fallback,
    name: 'Current Location',
    lat,
    lng,
    geocoded: true,
  };
}

function getCoordsFromBrowser(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export async function detectCurrentLocation() {
  if (typeof window === 'undefined' || !('geolocation' in navigator)) {
    throw new Error('Location detection is not supported in this browser.');
  }

  let position;
  try {
    // Fast / balanced attempt first (works reliably on desktop Wi-Fi & mobile)
    position = await getCoordsFromBrowser({
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 30000,
    });
  } catch (highAccError) {
    // Retry with coarse network location if GPS sensor timed out or wasn't available
    if (highAccError?.code === 1) {
      throw new Error('Location permission was denied. Allow location access in your browser site settings.');
    }
    try {
      position = await getCoordsFromBrowser({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 120000,
      });
    } catch (fallbackError) {
      if (fallbackError?.code === 1) {
        throw new Error('Location permission was denied. Allow location access in your browser site settings.');
      }
      throw new Error('Could not detect your current location. Check device location services or search manually.');
    }
  }

  const { latitude, longitude } = position.coords;
  const resolved = await reverseGeocodeCoords(latitude, longitude);
  return {
    ...resolved,
    detected: true,
  };
}
