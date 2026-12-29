/**
 * Build PostGIS-compatible WKT from GeoJSON so analysis includes
 * every Polygon / MultiPolygon part across all features.
 */

const EARTH_RADIUS_METERS = 6378137;
const MAX_MERCATOR_EXTENT = Math.PI * EARTH_RADIUS_METERS;
const WEB_MERCATOR_CODES = new Set(["3857", "900913", "3785", "102100", "102113"]);

function extractEpsgCode(crs) {
  const rawName = crs?.properties?.name || crs?.name;
  if (!rawName || typeof rawName !== "string") return null;
  const upper = rawName.toUpperCase();
  if (upper.includes("CRS84")) return "84";
  const match = upper.match(/EPSG(?::+|::?)(\d+)/);
  return match ? match[1] : rawName;
}

function mercatorToWgs84(x, y) {
  const lng = (x / EARTH_RADIUS_METERS) * (180 / Math.PI);
  const lat =
    (2 * Math.atan(Math.exp(y / EARTH_RADIUS_METERS)) - Math.PI / 2) *
    (180 / Math.PI);
  return [lng, lat];
}

function normalizePoint(point, forceMercator) {
  const x = Number(point[0]);
  const y = Number(point[1]);
  if (
    forceMercator ||
    ((Math.abs(x) > 180 || Math.abs(y) > 90) &&
      Math.abs(x) <= MAX_MERCATOR_EXTENT + 1 &&
      Math.abs(y) <= MAX_MERCATOR_EXTENT + 1)
  ) {
    return mercatorToWgs84(x, y);
  }
  return [x, y];
}

function closeRing(ring, forceMercator) {
  if (!Array.isArray(ring) || ring.length < 3) return null;
  const closed = ring.map((point) => normalizePoint(point, forceMercator));
  const first = closed[0];
  const last = closed[closed.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    closed.push([first[0], first[1]]);
  }
  return closed;
}

function ringToWkt(ring) {
  return `(${ring.map((point) => `${point[0]} ${point[1]}`).join(", ")})`;
}

function polygonCoordinatesToWktPart(coordinates, forceMercator) {
  if (!Array.isArray(coordinates) || !coordinates.length) return null;
  const rings = coordinates
    .map((ring) => closeRing(ring, forceMercator))
    .filter(Boolean);
  if (!rings.length) return null;
  return `(${rings.map(ringToWkt).join(", ")})`;
}

function collectPolygonParts(geometry, parts, forceMercator) {
  if (!geometry) return;

  if (geometry.type === "Polygon") {
    const part = polygonCoordinatesToWktPart(geometry.coordinates, forceMercator);
    if (part) parts.push(part);
    return;
  }

  if (geometry.type === "MultiPolygon") {
    (geometry.coordinates || []).forEach((polygonCoords) => {
      const part = polygonCoordinatesToWktPart(polygonCoords, forceMercator);
      if (part) parts.push(part);
    });
    return;
  }

  if (geometry.type === "GeometryCollection") {
    (geometry.geometries || []).forEach((child) =>
      collectPolygonParts(child, parts, forceMercator)
    );
  }
}

/**
 * @param {object} geojson FeatureCollection | Feature | Geometry
 * @returns {string} POLYGON(...) or MULTIPOLYGON(...)
 */
function geojsonToWkt(geojson) {
  if (!geojson) {
    throw new Error("Invalid GeoJSON: empty input");
  }

  const crsCode = extractEpsgCode(geojson.crs);
  const forceMercator = Boolean(crsCode && WEB_MERCATOR_CODES.has(crsCode));
  const parts = [];

  if (geojson.type === "FeatureCollection") {
    (geojson.features || []).forEach((feature) =>
      collectPolygonParts(feature?.geometry, parts, forceMercator)
    );
  } else if (geojson.type === "Feature") {
    collectPolygonParts(geojson.geometry, parts, forceMercator);
  } else {
    collectPolygonParts(geojson, parts, forceMercator);
  }

  if (!parts.length) {
    throw new Error("Invalid GeoJSON: no polygon geometry found");
  }

  if (parts.length === 1) {
    return `POLYGON${parts[0]}`;
  }

  return `MULTIPOLYGON(${parts.join(", ")})`;
}

module.exports = { geojsonToWkt };
