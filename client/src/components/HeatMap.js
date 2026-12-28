/* global google */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import { Map, Polygon, GoogleApiWrapper, InfoWindow, Polyline} from 'google-maps-react';
import { useSelector } from 'react-redux';
import BaseLayerToggle from './generatereport/BaseLayerToggle';
import MapScaleBar from './generatereport/MapScaleBar';
import { restrictGoogleMapToIndia } from '../config/indiaBounds';

const HeatMap = (data) => {
  const [gridBounds, setGridBounds] = useState({ latMin: 0, latMax: 0, lngMin: 0, lngMax: 0 });
  const completeListOfSpeciesGi = useSelector(state => state?.UserReducer?.completeListOfSpeciesGi);
  const [maxValue, setMaxValue] = useState(null);
  const [hoveredCoords, setHoveredCoords] = useState(null);
  const [uniqueIdentifiersCount, setUniqueIdentifiersCount] = useState({});
  const [polyCount, setPolyCount] = useState(null);
  const [newBufferdata, setNewBufferdata] = useState(null);
  const isBaseLayerControlled = data.mapBaseLayer != null;
  const [internalMapBaseLayer, setInternalMapBaseLayer] = useState('roadmap'); // roadmap | hybrid
  const mapBaseLayer = isBaseLayerControlled ? data.mapBaseLayer : internalMapBaseLayer;
  const setMapBaseLayer = (next) => {
    if (data.onMapBaseLayerChange) data.onMapBaseLayerChange(next);
    if (!isBaseLayerControlled) setInternalMapBaseLayer(next);
  };
  const heatMapInstanceRef = useRef(null);
  const [heatMapInstance, setHeatMapInstance] = useState(null);


  // Consistency constant for the grid resolution (~5 km)
  const STEP_SIZE = 0.045;

  // Snap to cell SW corner so data keys align with drawn squares
  const snapToGrid = (value) => {
    const result = Math.floor(value / STEP_SIZE + 1e-9) * STEP_SIZE;
    return parseFloat(result.toFixed(3));
  };

  // 1. DATA PROCESSING - Map species counts to grid keys
  useEffect(() => {
    const locationMap = {};
    if (!completeListOfSpeciesGi) return;

    completeListOfSpeciesGi.forEach(entry => {
      const latNum = Number(entry.latitude);
      const lngNum = Number(entry.longitude);
      if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return;

      const lat = snapToGrid(latNum);
      const long = snapToGrid(lngNum);
      const latLongKey = `${lat}X${long}`;
      if (!locationMap[latLongKey]) { locationMap[latLongKey] = new Set(); }
      locationMap[latLongKey].add(entry.groupIdentifier);
    });

    const result = {};
    for (const [latLong, groupIds] of Object.entries(locationMap)) {
      result[latLong] = groupIds.size;
    }
    setUniqueIdentifiersCount(result);
  }, [completeListOfSpeciesGi]);

  useEffect(() => {
    const values = Object.values(uniqueIdentifiersCount);
    if (values.length > 0) {
      const maxV = Math.max(...values);
      if (maxV > 0) {
        setMaxValue(maxV);
        if (data.sethighestNumber) data.sethighestNumber(maxV);
      }
    }
  }, [uniqueIdentifiersCount]);

  // Paths may be one ring [{lat,lng},...] or MultiPolygon parts [[{lat,lng},...], ...]
  const getPolygonParts = (paths) => {
    if (!paths || !Array.isArray(paths) || paths.length === 0) return [];
    if (Array.isArray(paths[0]) && paths[0][0] && typeof paths[0][0].lat === 'number') {
      return paths.filter((ring) => Array.isArray(ring) && ring.length > 0);
    }
    if (paths[0] && typeof paths[0].lat === 'number') {
      return [paths];
    }
    return [];
  };

  const geometryCoordsToPaths = (geometry) => {
    if (!geometry?.coordinates) return null;
    if (geometry.type === 'MultiPolygon') {
      const parts = (geometry.coordinates || [])
        .map((polygon) => polygon?.[0]?.map((c) => ({ lng: c[0], lat: c[1] })))
        .filter((path) => path?.length);
      if (!parts.length) return null;
      return parts.length === 1 ? parts[0] : parts;
    }
    // Polygon (and buffered Polygon): outer ring only
    const ring = geometry.coordinates[0];
    if (!ring?.length) return null;
    return ring.map((c) => ({ lng: c[0], lat: c[1] }));
  };

  // 2. BUFFER DATA PARSING
  useEffect(() => {
    if (!data.bufferData) return;
    let geometry = null;
    if (data.bufferData.type === 'FeatureCollection') {
      geometry = data.bufferData?.features?.[0]?.geometry;
    } else if (data.bufferData.type === 'Feature') {
      geometry = data.bufferData?.geometry;
    }
    const paths = geometryCoordsToPaths(geometry);
    if (paths) {
      setNewBufferdata(paths);
    }
  }, [data.bufferData]);

  // 3. GRID BOUNDS - Use Buffer area to determine grid size
  useEffect(() => {
    const pathsToMeasure = (newBufferdata && newBufferdata.length > 0) ? newBufferdata : data.paths;
    if (!pathsToMeasure || !Array.isArray(pathsToMeasure)) return;

    const flattenArray = (arr) => arr.reduce((acc, val) => acc.concat(Array.isArray(val) ? flattenArray(val) : val), []);
    const flattened = flattenArray(pathsToMeasure);
    
    const latitudes = flattened.map(p => p.lat).filter(x => typeof x === 'number' && !isNaN(x));
    const longitudes = flattened.map(p => p.lng).filter(x => typeof x === 'number' && !isNaN(x));

    if (latitudes.length > 0) {
      setGridBounds({
        latMin: Math.min(...latitudes),
        latMax: Math.max(...latitudes),
        lngMin: Math.min(...longitudes),
        lngMax: Math.max(...longitudes)
      });
    }
  }, [data.paths, newBufferdata]);

  // Bands match Report.js legend; opacity scales with effort so 0% stays blank
  const getColorAndOpacity = (hotspot) => {
    if (hotspot >= 70) return { color: '#562377', fillOpacity: 0.9 };
    if (hotspot >= 30) return { color: '#3949ab', fillOpacity: 0.75 };
    if (hotspot >= 10) return { color: '#5c6bc0', fillOpacity: 0.6 };
    if (hotspot >= 3) return { color: '#7986cb', fillOpacity: 0.45 };
    if (hotspot >= 1) return { color: '#c5cae9', fillOpacity: 0.3 };
    // 0% — transparent fill, grid stroke still drawn so empty cells are visible
    return { color: '#FFFFFF', fillOpacity: 0 };
  };

  // 5. CLIPPING HELPERS — support MultiPolygon (OR across parts)
  const isPointInRing = (point, ring) => {
    if (!ring || ring.length === 0) return false;
    const x = point.lng, y = point.lat;
    let isInside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i].lng, yi = ring[i].lat;
      const xj = ring[j].lng, yj = ring[j].lat;
      const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
      if (intersect) isInside = !isInside;
    }
    return isInside;
  };

  const isPointInPolygon = (point, polygon) => {
    const parts = getPolygonParts(polygon);
    return parts.some((ring) => isPointInRing(point, ring));
  };

  const lineIntersection = (A, B, C, D) => {
    const den = (A.lng - B.lng) * (C.lat - D.lat) - (A.lat - B.lat) * (C.lng - D.lng);
    if (den === 0) return null;
    const t = ((A.lng - C.lng) * (C.lat - D.lat) - (A.lat - C.lat) * (C.lng - D.lng)) / den;
    const u = ((A.lng - C.lng) * (A.lat - B.lat) - (A.lat - C.lat) * (A.lng - B.lng)) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      return { lat: A.lat + t * (B.lat - A.lat), lng: A.lng + t * (B.lng - A.lng) };
    }
    return null;
  };

  const clipAgainstRing = (square, polyBoundary) => {
    const clipped = [];
    for (let i = 0; i < square.length; i++) {
      const p1 = square[i], p2 = square[(i + 1) % square.length];
      const in1 = isPointInRing(p1, polyBoundary), in2 = isPointInRing(p2, polyBoundary);
      if (in1) clipped.push(p1);
      if (in1 !== in2) {
        for (let j = 0; j < polyBoundary.length; j++) {
          const intersect = lineIntersection(p1, p2, polyBoundary[j], polyBoundary[(j + 1) % polyBoundary.length]);
          if (intersect) { clipped.push(intersect); break; }
        }
      }
    }
    return clipped;
  };

  const clipPolygon = (square, boundary) => {
    const parts = getPolygonParts(boundary);
    if (!parts.length) return [];
    const relevant = parts.filter((ring) => square.some((p) => isPointInRing(p, ring)));
    const targets = relevant.length ? relevant : parts;
    let best = [];
    targets.forEach((ring) => {
      const clipped = clipAgainstRing(square, ring);
      if (clipped.length > best.length) best = clipped;
    });
    return best;
  };

  // 6. GRID GENERATION - Fixed Keys and Hover Data
  const generateGrid = useMemo(() => {
    const polygons = [];
    const { latMin, latMax, lngMin, lngMax } = gridBounds;
    if (latMin === 0 || !maxValue) return [];

    const boundary = (newBufferdata && newBufferdata.length > 0) ? newBufferdata : data.paths;
    
    // Start at the SW corner of the cell that contains the boundary min
    const startLat = snapToGrid(latMin);
    const startLng = snapToGrid(lngMin);

    let count = 0;
    for (let lat = startLat; lat <= latMax + STEP_SIZE; lat += STEP_SIZE) {
      for (let lng = startLng; lng <= lngMax + STEP_SIZE; lng += STEP_SIZE) {
        const rLat = snapToGrid(lat);
        const rLng = snapToGrid(lng);
        const nextLat = parseFloat((rLat + STEP_SIZE).toFixed(3));
        const nextLng = parseFloat((rLng + STEP_SIZE).toFixed(3));
        
        const square = [
          { lat: rLat, lng: rLng }, 
          { lat: nextLat, lng: rLng },
          { lat: nextLat, lng: nextLng }, 
          { lat: rLat, lng: nextLng },
          { lat: rLat, lng: rLng }
        ];

        const cornersInside = square.filter(p => isPointInPolygon(p, boundary));
        if (cornersInside.length === 0) continue;

        let finalPaths = (cornersInside.length < square.length) ? clipPolygon(square, boundary) : square;
        if (finalPaths.length < 3) continue;

        const latLngKey = `${rLat}X${rLng}`;
        const hotspot = uniqueIdentifiersCount[latLngKey] || 0;
        const normalized = hotspot > 0 ? Math.ceil((hotspot * 100) / maxValue) : 0;
        const { color, fillOpacity } = getColorAndOpacity(normalized);

        polygons.push(
          <Polygon
            key={`cell-${rLat}-${rLng}-${count}`}
            paths={finalPaths}
            strokeColor="#000000"
            strokeWeight={0.35}
            fillColor={color}
            fillOpacity={fillOpacity}
            onMouseover={() => setHoveredCoords({ 
                lat: rLat, 
                lng: rLng, 
                latLngString: `${rLat} X ${rLng} & ${normalized}%` 
            })}
            onMouseout={() => setHoveredCoords(null)}
            zIndex={100}
          />
        );
        count++;
      }
    }
    if (data.setPolygonsCount) data.setPolygonsCount(count);
    return polygons;
  }, [gridBounds, maxValue, uniqueIdentifiersCount, newBufferdata, data.paths]);

  useEffect(() => {
    const map = heatMapInstanceRef.current;
    if (!map || !data.google?.maps?.MapTypeId) return;
    map.setMapTypeId(
      mapBaseLayer === 'hybrid'
        ? data.google.maps.MapTypeId.HYBRID
        : data.google.maps.MapTypeId.ROADMAP
    );
  }, [mapBaseLayer, data.google]);

  return (
    <div className="map-container relative flex justify-between items-start h-[70vh] w-[91vw] md:w-[70vw]">
      {!data.hideBaseLayerToggle && (
        <BaseLayerToggle
          value={mapBaseLayer}
          onChange={setMapBaseLayer}
          style={{ position: 'absolute', top: 8, right: 8, zIndex: 1100 }}
        />
      )}
      <MapScaleBar map={heatMapInstance} />
      {gridBounds.latMin !== 0 && (
        <Map
          google={data.google}
          mapType={mapBaseLayer}
          initialCenter={{ lat: (gridBounds.latMin + gridBounds.latMax) / 2, lng: (gridBounds.lngMin + gridBounds.lngMax) / 2 }}
          onReady={(mapProps, map) => {
            heatMapInstanceRef.current = map;
            restrictGoogleMapToIndia(map);
            setHeatMapInstance(map);
            if (typeof data.onMapInstance === 'function') data.onMapInstance(map);
            if (data.google?.maps?.MapTypeId) {
              map.setMapTypeId(
                mapBaseLayer === 'hybrid'
                  ? data.google.maps.MapTypeId.HYBRID
                  : data.google.maps.MapTypeId.ROADMAP
              );
            }
            if (data.onMapReady && !data.mapZoomOut) data.onMapReady(mapProps, map);
          }}
          zoom={data.zoom || 7}
          style={{ height: "70vh", width: window.innerWidth > 758 ? '70vw' : '91vw' }}
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={false}
          scaleControl={false}
          clickableIcons={false}
          styles={[
            { featureType: "poi", stylers: [{ visibility: "off" }] },
            { featureType: "transit", stylers: [{ visibility: "off" }] },
            {
              featureType: "road",
              elementType: "labels.icon",
              stylers: [{ visibility: "off" }],
            },
          ]}
        >
          {generateGrid}
          
          {data.mapBoundary && (
            data.isLine ? (
              <Polyline
                key="heatmap-boundary-line"
                path={data.mapBoundary}
                strokeColor="#0000FF"
                strokeWeight={2.5}
                strokeOpacity={1.0}
                zIndex={150}
              />
            ) : (
              getPolygonParts(data.mapBoundary).map((part, index) => (
                <Polygon
                  key={`heatmap-boundary-poly-${index}`}
                  paths={part}
                  strokeColor="#0000FF"
                  strokeWeight={2}
                  fillOpacity={0}
                  zIndex={150}
                />
              ))
            )
          )}

          {newBufferdata &&
            getPolygonParts(newBufferdata).map((part, index) => (
              <Polygon
                key={`heatmap-buffer-${index}`}
                paths={part}
                strokeColor="#4F9BC0"
                strokeWeight={1.5}
                fillOpacity={0}
                zIndex={151}
              />
            ))}
          
          <InfoWindow 
            visible={!!hoveredCoords?.latLngString} 
            position={{ lat: Number(hoveredCoords?.lat), lng: Number(hoveredCoords?.lng) }}
          >
            <div style={{ zIndex: '1000', color: '#000' }}>
              <p>{hoveredCoords?.latLngString}</p>
            </div>
          </InfoWindow>
        </Map>
      )}
    </div>
  );
};

export default GoogleApiWrapper({
  apiKey: process.env.REACT_APP_API_KEY,
})(HeatMap);

