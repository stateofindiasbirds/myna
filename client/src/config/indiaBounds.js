/** The application is India specific: keep every map inside (a margin around) India. */
export const INDIA_BOUNDS = {
  north: 37.0841,
  south: 6.4627,
  east: 97.395,
  west: 68.17665,
};

export const INDIA_CENTER = { lat: 22.5, lng: 80.5 };

const isSmallScreen = () => typeof window !== "undefined" && window.innerWidth < 768;
export const INDIA_MIN_ZOOM = () => (isSmallScreen() ? 4 : 5);
export const INDIA_DEFAULT_ZOOM = () => (isSmallScreen() ? 4 : 5);

/** Leaflet: [[south, west], [north, east]] with a small padding */
export const INDIA_LEAFLET_BOUNDS = [
  [INDIA_BOUNDS.south - 1, INDIA_BOUNDS.west - 1],
  [INDIA_BOUNDS.north + 1, INDIA_BOUNDS.east + 1],
];

/** Google Maps: lock panning/zooming to India. Call from the map's onReady. */
export const restrictGoogleMapToIndia = (map) => {
  if (!map?.setOptions) return;
  map.setOptions({
    restriction: { latLngBounds: INDIA_BOUNDS, strictBounds: true },
    minZoom: INDIA_MIN_ZOOM(),
  });
};
