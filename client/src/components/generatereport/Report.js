import React, { Fragment, useEffect, useState, useRef, useCallback, useMemo } from "react";
import { Map, Marker, GoogleApiWrapper, Polygon, InfoWindow, Polyline } from 'google-maps-react';
import Table2X2 from "./reportcomponents/Table2X2";
import Table3XN from "./reportcomponents/Table3XN";
import ProgressChart from "./reportcomponents/ProgressChart";
import WideCardForReport from "./reportcomponents/WideCardForReport";
import CustomStyleCards from "./reportcomponents/CustomStyleCards";
import { Card, Grid, Tooltip } from "@mui/material";
import { useMediaQuery } from "react-responsive";
import Group86 from "../../assets/images/Group 86.png";
import Group_26 from "../../assets/images/Group 26.png";
import Layer_1 from "../../assets/images/Layer_1.png";
import Layer_2 from "../../assets/images/Layer_2.png";
import India from "../../assets/images/India.png";
import whiteLogo from "../../assets/images/whiteLogo.png";
import VU_Logo from "../../assets/images/VU.png";
import CR_Logo from "../../assets/images/CR.png";
import EN_Logo from "../../assets/images/EN.png";
import NT_Logo from "../../assets/images/NT.png";
import TableCard from "./reportcomponents/TableCard";
import { handleDownloadPdf } from "./helpers/generatePdf";
import dayjs from "dayjs";
import Logo from "../../assets/images/logo.png";
import CompleteListOfSpecies from "./reportcomponents/CompleteListofSpecies";
import { RESET_ALL_DATA } from "../../redux/action";
import { connect, useSelector } from "react-redux";
import SeasonalChart from "./reportcomponents/SeasonalChart";
import "./style.css";
import CloseIcon from "@mui/icons-material/Close";
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import ReoprtSkeleton from "./ReoprtSkeleton";
import TableForEffortVariables from "./reportcomponents/TableForEffortVariables";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { calculateCentroid, calculateZoom, createTrackMiddlewareForPdfGenerate } from "./helpers/helperFunctions";
import CustomHeatMap from '../HeatMap';
import Chart from "./BarChart";
import * as turf from '@turf/turf';
import BaseLayerToggle from "./BaseLayerToggle";
import MapScaleBar from "./MapScaleBar";
import { useTranslation } from "react-i18next";
import {
  getReportLabels,
  displayState,
  displayDistrict,
  displayLocality,
} from "../../i18n/reportLabels";
import LanguageSwitcher from "../LanguageSwitcher";
import { normalizeLanguage } from "../../i18n";
import { restrictGoogleMapToIndia } from "../../config/indiaBounds";


// import { position } from "html2canvas/dist/types/css/property-descriptors/position";
function Report(props) {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
  const labels = getReportLabels(activeLang);
  const {
    boundary,
    setBoundary,
    dataForMap,
    selectedState,
    selectedCounty,
    uploadedgeojson,
    getCountByScientificName,
    getDataForIucnRedListTable,
    getDataForEndemicSpeciesTable,
    getMostCommonSpeciesData,
    getSeasonalChartData,
    getHotspotAreas,
    completeListOfSpecies,
    getDataForWaterbirdCongregation,
    getEffortDetails,
    getSoibConcernStatus,
    RESET_ALL_DATA,
    reportName,
    setUploadedgeojson,
    setIsZoomRequired,
    setShowreport,
    editedData,
    setEditedData,
    selectedLocality,
    setSelectedLocality,
    setSelectedCounty,
    setSelectedState,
    localityPin,
    startDate,
    endDate,
    area,
    completeListOfSpeciesFetchSuccessFully,
    mediumForReport,
    setBufferArea
  } = props;

  const localizedReportTitle = selectedLocality
    ? displayLocality(selectedLocality, activeLang)
    : selectedCounty
      ? displayDistrict(selectedCounty, activeLang)
      : selectedState
        ? displayState(selectedState, activeLang)
        : reportName;

  const showDistrictBoundary = !selectedLocality;


  const isTablet = useMediaQuery({ minWidth: 106, maxWidth: 624 });
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const [pdfDownloadStatus, setPdfDownloadStatus] = useState("Download Pdf");
  const [changeLayoutForReport, setChangeLayoutForReport] = useState(false);
  const [activeMarker, setActiveMarker] = useState(null);
  const [center, setCenter] = useState(null);
  const [showInfoWindow, setShowInfoWindow] = useState(false);
  const [newZoom, setNewZoom] = useState(null);
  const [gridBounds, setGridBounds] = useState({ latMin: 0, latMax: 0, lngMin: 0, lngMax: 0 });
  const [polygonData, setPolygonData] = useState([]);
  const [isBarChartloaded, setIsBarChartloaded] = useState(false);
  const [showHeatMap, setShowHeatMap] = useState(false);
  const [polygonsCount, setPolygonsCount] = useState(null);
  const [stateName, setStateName] = useState(false);
  const allYearsCount = useSelector((state) => state?.UserReducer?.getAllYearsCount) || {};
  const completeListOfSpeciesGi = useSelector(state => state?.UserReducer?.completeListOfSpeciesGi);
  const [mapZoomOut, setMapZoomOut] = useState(false);
  const [highestNumber, sethighestNumber] = useState(null);
  const [newBufferdata, setNewBufferdata] = useState(null);
  const [mapBaseLayer, setMapBaseLayer] = useState("roadmap"); // roadmap | hybrid
  const reportMapInstanceRef = useRef(null);
  const heatMapInstanceRef = useRef(null);
  const [reportMapInstance, setReportMapInstance] = useState(null);

  const applyMapBaseLayer = (map) => {
    if (!map || !props.google?.maps?.MapTypeId) return;
    map.setMapTypeId(
      mapBaseLayer === "hybrid"
        ? props.google.maps.MapTypeId.HYBRID
        : props.google.maps.MapTypeId.ROADMAP
    );
  };

  const waitForMapTiles = (map, timeoutMs = 1500) =>
    new Promise((resolve) => {
      if (!map || !props.google?.maps?.event) {
        resolve();
        return;
      }
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timeout = setTimeout(finish, timeoutMs);
      props.google.maps.event.addListenerOnce(map, "tilesloaded", () => {
        clearTimeout(timeout);
        // Brief paint delay so hybrid/satellite tiles are on screen for html2canvas
        setTimeout(finish, 250);
      });
    });

  useEffect(() => {
    if (Object.keys(allYearsCount).length > 0) {
      setIsBarChartloaded(true);
    }
  }, [allYearsCount]);

  useEffect(() => {
    if (completeListOfSpeciesGi.length > 0) {
      // console.log("completeListOfSpeciesGi.length",completeListOfSpeciesGi.length)
      setShowHeatMap(true);
    }
  }, [completeListOfSpeciesGi])


  const downloadPdfProgress = {
    "Download Pdf": "w-[0%]",
    "Creating Layout..": "w-[20%]",
    "Gathering Data...": "w-[30%]",
    "Creating Tables...": "w-[50%]",
    "Writing Images...": "w-[60%]",
    "Almost Done...": "w-[70%]",
    "Download will begin shortly...": "w-[90%]",
    Completed: "w[100%]",
  };
  const today = new Date();
  const formattedDate =
    today.getDate() +
    " " +
    monthNames[today.getMonth()] +
    " " +
    today.getFullYear();
  const PrintScreen = useRef();
  const otherScreen = useRef();
  const mostCommonSpeciesDiv = useRef();
  const seasonalChartDiv = useRef();
  const header = useRef();
  const footer = useRef();
  const chartRef = useRef();
  const heatmapRef = useRef();

  // const closeHandler = () => {
  //   if (!selectedState && editedData) {
  //     // Use the geometryType we identified earlier
  //     const feature = dataForMap?.features?.[0] || dataForMap;
  //     const geometryType = feature?.geometry?.type;
  //     console.log(">>>>>>>>>>>>>>>>>>>>geometryType", geometryType)
  //     const isLine = geometryType === "LineString";

  //     const latlngs = isLine
  //       ? editedData.map((point) => [point.lng, point.lat]) // Flat for Line
  //       : [editedData.map((point) => [point.lng, point.lat])]; // Nested for Polygon

  //     const featureCollection = {
  //       type: "FeatureCollection",
  //       features: [
  //         {
  //           type: "Feature",
  //           properties: {},
  //           geometry: {
  //             type: isLine ? "LineString" : "Polygon",
  //             coordinates: latlngs,
  //           },
  //         },
  //       ],
  //     };
  //     setUploadedgeojson(featureCollection);
  //   }
  //   setIsZoomRequired(true);
  //   RESET_ALL_DATA();
  //   setSelectedCounty("");
  //   setSelectedLocality("");
  //   setSelectedState("");
  //   setEditedData(null);
  //   setBoundary(null);
  //   setShowreport(null);
  //   setBufferArea(0);
  // };

  const closeHandler = () => {
    if (!selectedState && editedData) {
      // Prefer MultiPolygon FeatureCollection when multiple rings were drawn
      const convertedEdited = formatEditedData(editedData);
      if (convertedEdited?.features?.length) {
        setUploadedgeojson(convertedEdited);
      } else {
        const feature = dataForMap?.features?.[0] || dataForMap;
        const geometryType = feature?.geometry?.type || (isLine ? "LineString" : "Polygon");
        const isLineShape = geometryType === "LineString" || geometryType === "polyline";

        const latlngs = isLineShape
          ? editedData.map((point) => [point.lng, point.lat])
          : [editedData.map((point) => [point.lng, point.lat])];

        setUploadedgeojson({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: {},
              geometry: {
                type: geometryType,
                coordinates: latlngs,
              },
            },
          ],
        });
      }
    }

    // 3. COMPLETE CLEANUP: Wipe UI elements, buffers, and layers cleanly
    setIsZoomRequired(true);
    RESET_ALL_DATA();
    setSelectedCounty("");
    setSelectedLocality("");
    setSelectedState("");
    // setEditedData(null);
    // setBoundary(null);
    setShowreport(null);
    // setBufferArea(0);         // Reset buffer metric tracker
    // setNewBufferdata(null);    // CLEAR old calculated buffer polygon geometries
    // setPolygonData([]);       // Flush existing hotspot grid layers
    setGridPolygonsDataForMap([]); // Clear rendering layers
  };

  // const closeHandler = () => {
  //   if (!selectedState && editedData) {
  //     const latlngs = [editedData.map((point) => [point.lng, point.lat])];
  //     const featureCollection = {
  //       type: "FeatureCollection",
  //       features: [
  //         {
  //           type: "Feature",
  //           properties: {},
  //           geometry: {
  //             type: "Polygon",
  //             coordinates: [...latlngs],
  //           },
  //         },
  //       ],
  //     };
  //     setUploadedgeojson(featureCollection);
  //   }
  //   setIsZoomRequired(true);
  //   RESET_ALL_DATA();
  //   setSelectedCounty("");
  //   setSelectedLocality("");
  //   setSelectedState("");
  //   setEditedData(null);
  //   setBoundary(null);
  //   setShowreport(null);
  // };

  // console.log("dataForMap",dataForMap);
  // let convertedData = dataForMap?.features[0]?.geometry?.coordinates[0]?.map(([lng, lat]) => ({ lat, lng }));
  const feature = dataForMap?.features?.[0] || dataForMap;
  const geometry = feature?.geometry;



  const type = geometry?.type;

  // null (not []) so || fallbacks can reach geography MultiPolygon paths
  let convertedData = null;
  // Disjoint MultiPolygon parts — one Google Polygon path each (upload or drawn)
  let uploadedMultiPolygonPaths = null;
  const isEditedMultiPolygon =
    Array.isArray(editedData?.[0]) &&
    editedData[0]?.[0] &&
    typeof editedData[0][0].lat === "number";

  if (type === "Polygon") {
    // Polygons have an extra level of nesting: [[ [lng, lat], [lng, lat] ]]
    const ring = geometry.coordinates[0]?.map(([lng, lat]) => ({ lat, lng }));
    convertedData = ring?.length ? ring : null;
  } else if (type === "LineString") {
    // LineStrings are: [ [lng, lat], [lng, lat] ]
    const line = geometry.coordinates?.map(([lng, lat]) => ({ lat, lng }));
    convertedData = line?.length ? line : null;
  } else if (type === "MultiPolygon") {
    uploadedMultiPolygonPaths = (geometry.coordinates || [])
      .map((polygon) => polygon?.[0]?.map(([lng, lat]) => ({ lat, lng })))
      .filter((path) => path?.length);
    // Keep a flat path for center/fallback calculations
    convertedData = uploadedMultiPolygonPaths.length
      ? uploadedMultiPolygonPaths.flat()
      : null;
  }
  if (editedData) {
    if (isEditedMultiPolygon) {
      // Manually drawn multiple polygons — same MultiPolygon path list as uploads
      uploadedMultiPolygonPaths = editedData;
      convertedData = editedData.flat();
    } else {
      convertedData = null;
      uploadedMultiPolygonPaths = null;
    }
  }

  const hasPath = (path) => Array.isArray(path) && path.length > 0;

  // Stable path conversion — depend on `boundary` so we don't rebuild every render
  const { boundaryData, boundaryMultiPolygonPaths, geographyBoundaryPaths, formattedData } =
    useMemo(() => {
      const geometry = boundary?.features?.[0]?.geometry;
      if (!geometry) {
        return {
          boundaryData: null,
          boundaryMultiPolygonPaths: null,
          geographyBoundaryPaths: null,
          formattedData: null,
        };
      }

      // Downsample very dense district rings so Google Maps reliably paints them
      const toLatLngRing = (ring) => {
        if (!Array.isArray(ring) || ring.length < 3) return null;
        const step = ring.length > 1200 ? Math.ceil(ring.length / 800) : 1;
        const simplified = [];
        for (let i = 0; i < ring.length; i += step) {
          const pt = ring[i];
          if (!Array.isArray(pt) || pt.length < 2) continue;
          const lng = Number(pt[0]);
          const lat = Number(pt[1]);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          simplified.push({ lat, lng });
        }
        // Ensure ring is closed for Polygon rendering
        if (simplified.length >= 3) {
          const first = simplified[0];
          const last = simplified[simplified.length - 1];
          if (first.lat !== last.lat || first.lng !== last.lng) {
            simplified.push({ ...first });
          }
        }
        return simplified.length >= 4 ? simplified : null;
      };

      if (geometry.type === "Polygon") {
        const ring = toLatLngRing(geometry.coordinates?.[0]);
        return {
          boundaryData: ring,
          boundaryMultiPolygonPaths: null,
          geographyBoundaryPaths: ring,
          formattedData: null,
        };
      }

      if (geometry.type === "MultiPolygon") {
        const parts = (geometry.coordinates || [])
          .map((polygon) => toLatLngRing(polygon?.[0]))
          .filter(Boolean);
        return {
          boundaryData: null,
          boundaryMultiPolygonPaths: parts.length ? parts : null,
          geographyBoundaryPaths: parts.length === 1 ? parts[0] : null,
          formattedData: parts.length ? parts : null,
        };
      }

      return {
        boundaryData: null,
        boundaryMultiPolygonPaths: null,
        geographyBoundaryPaths: null,
        formattedData: null,
      };
    }, [boundary]);

  useEffect(() => {
    if (getHotspotAreas.length > 0 && polygonData.length === 0) {
      setPolygonData(getHotspotAreas);
    }
  }, [getHotspotAreas]);


  useEffect(() => {
    // Safe navigation using ?. prevents the crash if features[0] is missing
    const stateName = dataForMap?.features?.[0]?.properties?.STATE_NAME;
    const stateN = dataForMap?.features?.[0]?.properties?.STATE_N;

    if (stateName || stateN) {
      setStateName(true);
    }
  }, [dataForMap]);

  const getPolygonCenter = (polygon, google) => {
    if (polygon && polygon.length > 0 && google) {
      const bounds = new google.maps.LatLngBounds();

      const flattenPolygon = (polygon) => {
        return polygon.flatMap((part) => {
          if (Array.isArray(part[0])) {
            return flattenPolygon(part);
          }
          return part;
        });
      };

      const flattenedPolygon = flattenPolygon(polygon);

      flattenedPolygon.forEach((point) => {
        if (isFinite(point.lat) && isFinite(point.lng)) {
          bounds.extend(new google.maps.LatLng(point.lat, point.lng));
        } else {
        }
      });

      const center = bounds.getCenter();

      const centerLat = center.lat();
      const centerLng = center.lng();

      if (isNaN(centerLat) || isNaN(centerLng)) {
        const totalPoints = flattenedPolygon.length;
        const latSum = flattenedPolygon.reduce((sum, point) => sum + point.lat, 0);
        const lngSum = flattenedPolygon.reduce((sum, point) => sum + point.lng, 0);
        const manualCenter = {
          lat: latSum / totalPoints,
          lng: lngSum / totalPoints,
        };

        return manualCenter;
      }

      return { lat: centerLat, lng: centerLng };
    }

    return { lat: 25.21, lng: 79.32 };
  };


  const mapRef = useRef(null);

  // Flatten one ring or many rings into LatLngBounds
  const getBoundsForPolygon = (paths) => {
    const bounds = new props.google.maps.LatLngBounds();
    const rings =
      Array.isArray(paths?.[0]) && paths[0]?.[0]?.lat != null
        ? paths
        : hasPath(paths)
          ? [paths]
          : [];
    rings.forEach((ring) => {
      ring.forEach((coord) => {
        if (coord?.lat != null && coord?.lng != null) {
          bounds.extend(new props.google.maps.LatLng(coord.lat, coord.lng));
        }
      });
    });
    return bounds;
  };

  // This will be triggered when the map is loaded
  const onMapReady = (mapProps, map) => {
    const dataToUse =
      (showDistrictBoundary &&
        (boundaryData ||
          (boundaryMultiPolygonPaths?.length
            ? boundaryMultiPolygonPaths
            : null))) ||
      uploadedMultiPolygonPaths ||
      convertedData ||
      (!isEditedMultiPolygon ? editedData : null) ||
      formattedData;

    if (hasPath(dataToUse) || (Array.isArray(dataToUse?.[0]) && dataToUse[0]?.[0]?.lat != null)) {
      const bounds = getBoundsForPolygon(dataToUse);
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds);
      }
    }
  };

  const geographyBoundaryOverlaysRef = useRef([]);
  const boundaryRef = useRef(boundary);
  boundaryRef.current = boundary;

  const clearGeographyBoundaryOverlays = () => {
    geographyBoundaryOverlaysRef.current.forEach((overlay) => {
      try {
        if (overlay?.setMap) overlay.setMap(null);
      } catch (_) {
        /* ignore */
      }
    });
    geographyBoundaryOverlaysRef.current = [];
    const map = reportMapInstanceRef.current;
    if (map?.data) {
      try {
        const toRemove = [];
        map.data.forEach((feature) => toRemove.push(feature));
        toRemove.forEach((feature) => map.data.remove(feature));
      } catch (_) {
        /* ignore */
      }
    }
  };

  const drawGeographyBoundaryOnMap = (map) => {
    if (!map || !props.google?.maps) return false;
    clearGeographyBoundaryOverlays();

    const geojson = boundaryRef.current;
    const geometry = geojson?.features?.[0]?.geometry;
    if (!geometry) return false;

    // Prefer Data layer — handles Polygon / MultiPolygon GeoJSON directly
    try {
      map.data.setStyle({
        strokeColor: "#2563EB",
        strokeOpacity: 1,
        strokeWeight: 3,
        fillColor: "#2563EB",
        fillOpacity: 0.08,
        zIndex: 150,
        clickable: false,
      });
      map.data.addGeoJson(
        geojson.type === "FeatureCollection"
          ? geojson
          : { type: "FeatureCollection", features: [geojson] }
      );

      const bounds = new props.google.maps.LatLngBounds();
      map.data.forEach((feature) => {
        feature.getGeometry()?.forEachLatLng?.((latLng) => bounds.extend(latLng));
      });
      if (!mapZoomOut && !bounds.isEmpty()) {
        map.fitBounds(bounds, 40);
      }
      return true;
    } catch (err) {
      console.warn("Data-layer boundary failed, falling back to Polygon:", err);
    }

    // Fallback: native Polygon overlays from memoized paths
    const parts = hasPath(boundaryData)
      ? [boundaryData]
      : boundaryMultiPolygonPaths?.length
        ? boundaryMultiPolygonPaths
        : [];
    if (!parts.length) return false;

    parts.forEach((path) => {
      const poly = new props.google.maps.Polygon({
        paths: path,
        strokeColor: "#2563EB",
        strokeOpacity: 1,
        strokeWeight: 3,
        fillColor: "#2563EB",
        fillOpacity: 0.08,
        zIndex: 150,
        clickable: false,
        map,
      });
      geographyBoundaryOverlaysRef.current.push(poly);
    });
    const bounds = getBoundsForPolygon(parts.length === 1 ? parts[0] : parts);
    if (!mapZoomOut && bounds && !bounds.isEmpty()) {
      map.fitBounds(bounds, 40);
    }
    return true;
  };

  const onReportMapReady = (mapProps, map) => {
    reportMapInstanceRef.current = map;
    restrictGoogleMapToIndia(map);
    setReportMapInstance(map);
    applyMapBaseLayer(map);
    const drewBoundary = drawGeographyBoundaryOnMap(map);
    if (!drewBoundary && !mapZoomOut) onMapReady(mapProps, map);
  };

  // Re-draw when boundary GeoJSON arrives/changes after the map is ready
  useEffect(() => {
    const map = reportMapInstanceRef.current;
    if (!map) return undefined;
    drawGeographyBoundaryOnMap(map);
    return () => clearGeographyBoundaryOverlays();
  }, [boundary, reportMapInstance, props.google]);

  // Re-fit when upload/draw paths arrive after the map has already mounted
  useEffect(() => {
    const map = reportMapInstanceRef.current;
    if (!map || mapZoomOut || !props.google) return;
    if (boundary?.features?.[0]?.geometry) return;
    const dataToUse =
      uploadedMultiPolygonPaths ||
      convertedData ||
      (!isEditedMultiPolygon ? editedData : null);
    if (
      hasPath(dataToUse) ||
      (Array.isArray(dataToUse?.[0]) && dataToUse[0]?.[0]?.lat != null)
    ) {
      const bounds = getBoundsForPolygon(dataToUse);
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds);
      }
    }
  }, [
    boundary,
    convertedData,
    editedData,
    uploadedMultiPolygonPaths,
    mapZoomOut,
    props.google,
  ]);

  useEffect(() => {
    applyMapBaseLayer(reportMapInstanceRef.current);
    applyMapBaseLayer(heatMapInstanceRef.current);
  }, [mapBaseLayer, props.google]);




  useEffect(() => {
    let cancelled = false;
    let delayTimeout;

    if (changeLayoutForReport) {
      window.dispatchEvent(new Event('resize'));
      delayTimeout = setTimeout(async () => {
        // Keep the preview basemap (Map | Satellite) for PDF screenshots
        applyMapBaseLayer(reportMapInstanceRef.current);
        applyMapBaseLayer(heatMapInstanceRef.current);
        await Promise.all([
          waitForMapTiles(reportMapInstanceRef.current),
          waitForMapTiles(heatMapInstanceRef.current),
        ]);
        if (cancelled) return;

        createTrackMiddlewareForPdfGenerate(mediumForReport)

        handleDownloadPdf(
          PrintScreen,
          otherScreen,
          chartRef,
          heatmapRef,
          mostCommonSpeciesDiv,
          seasonalChartDiv,
          header,
          footer,
          getDataForIucnRedListTable,
          getDataForEndemicSpeciesTable,
          getDataForWaterbirdCongregation,
          completeListOfSpecies,
          selectedState,
          selectedCounty,
          getHotspotAreas,
          setPdfDownloadStatus,
          setChangeLayoutForReport,
          reportName,
          formattedDate,
          Group86,
          Group_26,
          Layer_1,
          Layer_2,
          whiteLogo,
          India,
          NT_Logo,
          EN_Logo,
          CR_Logo,
          VU_Logo,
          getCountByScientificName?.indiaEndemic,
          getCountByScientificName?.scheduleI,
          getCountByScientificName?.soibHighPriority,
          getCountByScientificName?.iucnRedList,
          getCountByScientificName?.migrate,
          getCountByScientificName?.total,
          getCountByScientificName?.cmsAppendixSpecies,
          getCountByScientificName?.citesAppendixSpecies,
          getCountByScientificName?.soibConservationConcernSpecies,
          getCountByScientificName?.iucnRedListCategoriesCount
            ? getCountByScientificName?.iucnRedListCategoriesCount[
            "Near Threatened"
            ]
            : 0,
          getCountByScientificName?.iucnRedListCategoriesCount
            ? getCountByScientificName?.iucnRedListCategoriesCount["Vulnerable"]
            : 0,
          getCountByScientificName?.iucnRedListCategoriesCount
            ? getCountByScientificName?.iucnRedListCategoriesCount["Endangered"]
            : 0,
          getCountByScientificName?.iucnRedListCategoriesCount
            ? getCountByScientificName?.iucnRedListCategoriesCount[
            "Critically Endangered"
            ]
            : 0,
          getEffortDetails,
          getSoibConcernStatus,
          startDate,
          endDate,
          getSeasonalChartData,
          getReportLabels(normalizeLanguage(i18n.resolvedLanguage || i18n.language)),
          normalizeLanguage(i18n.resolvedLanguage || i18n.language),
          (() => {
            const lang = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
            return selectedLocality
              ? displayLocality(selectedLocality, lang)
              : selectedCounty
                ? displayDistrict(selectedCounty, lang)
                : selectedState
                  ? displayState(selectedState, lang)
                  : reportName;
          })()
        );
      }, 3000);
    }
    return () => {
      cancelled = true;
      // Clear the timeout if the component is unmounted or changeLayoutForReport changes
      if (delayTimeout) {
        clearTimeout(delayTimeout);
      }
    };
  }, [changeLayoutForReport, otherScreen, chartRef, heatmapRef, mapBaseLayer]);


  const [initialCenter, setInitialCenter] = useState({ lat: 25.21, lng: 79.32 });
  const [zoom, setZoom] = useState(9);
  const [gridPolygonsDataForMap, setGridPolygonsDataForMap] = useState([]);
  const [isRendered, setIsRendered] = useState(false);

  const generateGrid = (boundingBox) => {
    const grid = [];
    const gridSize = 0.045;

    for (let lat = boundingBox.minLat; lat <= boundingBox.maxLat; lat += gridSize) {
      for (let lng = boundingBox.minLng; lng <= boundingBox.maxLng; lng += gridSize) {
        const cellPolygon = [
          { lat, lng },
          { lat: lat + gridSize, lng },
          { lat: lat + gridSize, lng: lng + gridSize },
          { lat, lng: lng + gridSize },
        ];

        grid.push(cellPolygon);
      }
    }

    return grid;
  };

  const getBoundingBox = (coordinates) => {
    if (!Array.isArray(coordinates)) {
      return { minLat: 0, maxLat: 0, minLng: 0, maxLng: 0 };
    }

    const lats = coordinates.map(point => point[1]);
    const lngs = coordinates.map(point => point[0]);

    return {
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
      minLng: Math.min(...lngs),
      maxLng: Math.max(...lngs),
    };
  };

  const formatEditedData = (editedData) => {
    if (!Array.isArray(editedData) || editedData.length === 0) {
      return { type: "FeatureCollection", features: [] };
    }

    const closeRing = (ring) => {
      const coords = ring.map((point) => [point.lng, point.lat]);
      if (!coords.length) return coords;
      const first = coords[0];
      const last = coords[coords.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        coords.push([first[0], first[1]]);
      }
      return coords;
    };

    // Multiple drawn polygons: [[{lat,lng},...], [{lat,lng},...]]
    if (
      Array.isArray(editedData[0]) &&
      editedData[0]?.[0] &&
      editedData[0][0].lat !== undefined
    ) {
      const coordinates = editedData
        .map((ring) => [closeRing(ring)])
        .filter((polygon) => polygon[0]?.length >= 4);
      return {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: {
              type: coordinates.length > 1 ? "MultiPolygon" : "Polygon",
              coordinates:
                coordinates.length > 1 ? coordinates : coordinates[0] || [],
            },
            properties: {
              stroke: "#ff0000",
              "stroke-opacity": 1,
              "fill-opacity": 0,
            },
          },
        ],
      };
    }

    if (editedData[0] && editedData[0].lat !== undefined && editedData[0].lng !== undefined) {
      return {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: {
              type: "Polygon",
              coordinates: [closeRing(editedData)],
            },
            properties: {
              stroke: "#ff0000",
              "stroke-opacity": 1,
              "fill-opacity": 0,
            },
          },
        ],
      };
    }
    return { type: "FeatureCollection", features: [] };
  };

  useEffect(() => {
    if (editedData) {
      const convertedEditedData = formatEditedData(editedData);
      const geometry = convertedEditedData.features[0]?.geometry;
      if (!geometry) return;
      const ring =
        geometry.type === "MultiPolygon"
          ? geometry.coordinates?.[0]?.[0]
          : geometry.coordinates?.[0];
      if (!ring?.length) return;
      const boundingBox = getBoundingBox(ring);
      const grid = generateGrid(boundingBox);
      setGridPolygonsDataForMap(grid);
    }
  }, [editedData]);

  useEffect(() => {
    if (changeLayoutForReport) {
      const style = document.createElement('style');
      style.innerHTML = `
        .gm-style a {
          display: none !important;
        }
        button.gm-control-active.gm-fullscreen-control {
          display: none;
        }
        .gmnoprint {
          display: none;
        }
        .gm-style-iw-t {
         display: none;
       }
      `;
      style.id = "customMapStyles"; // Give the style a unique ID
      document.head.appendChild(style);
    } else {
      const existingStyle = document.getElementById("customMapStyles");
      if (existingStyle) {
        existingStyle.remove();
      }
    }
    return () => {
      const existingStyle = document.getElementById("customMapStyles");
      if (existingStyle) {
        existingStyle.remove();
      }
    };
  }, [changeLayoutForReport, boundaryData]);

  useEffect(() => {
    if (!boundary?.features?.[0]?.geometry) return;
    const geometry = boundary.features[0].geometry;
    const ring =
      geometry.type === "MultiPolygon"
        ? geometry.coordinates?.[0]?.[0]
        : geometry.coordinates?.[0];
    if (!ring?.length) return;
    const boundaryBoundingBox = getBoundingBox(ring);
    const boundaryGrid = generateGrid(boundaryBoundingBox);
    setGridPolygonsDataForMap(boundaryGrid);
  }, [changeLayoutForReport, boundary]);

  useEffect(() => {
    if (dataForMap && dataForMap.features && dataForMap.features.length > 0) {
      const geometry = dataForMap.features[0].geometry;
      const rings =
        geometry?.type === "MultiPolygon"
          ? (geometry.coordinates || []).map((polygon) => polygon?.[0]).filter(Boolean)
          : geometry?.coordinates?.[0]
            ? [geometry.coordinates[0]]
            : [];
      const polygonBoundary = rings
        .flat()
        .map((point) => ({ lat: point[1], lng: point[0] }));
      if (!polygonBoundary.length) return;
      const center = polygonBoundary.reduce(
        (sum, point) => ({ lat: sum.lat + point.lat, lng: sum.lng + point.lng }),
        { lat: 0, lng: 0 }
      );
      const zoom = 9.5;
      setInitialCenter({
        lat: center.lat / polygonBoundary.length,
        lng: center.lng / polygonBoundary.length,
      });
      setZoom(zoom);
      const boundingBox = getBoundingBox(rings[0]);
      const grid = generateGrid(boundingBox);
      setGridPolygonsDataForMap(grid);
    }
  }, [dataForMap]);


  const handleZoomChange = () => {
    setNewZoom(7);
  }

  const [downloadTriggered, setDownloadTriggered] = useState(false);

  const handleDownloadClick = () => {
    setMapZoomOut(true)
    if (otherScreen.current) {
      otherScreen.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        triggerDownload(true);
      }, 1000);
      setTimeout(() => {
        setMapZoomOut(false);
      }, 25000);
    } else {
      triggerDownload(false);
    }
  };



  const triggerDownload = (value) => {
    setDownloadTriggered(value);
    console.log('Initiating PDF download...');
    setChangeLayoutForReport(value);
    setTimeout(() => {
      scrollToTop();
    }, 1000);
  };
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };


  const timeoutRef = useRef(null);




  const MemoizedPolygonCenter = useMemo(() => {
    return {
      convertedData: hasPath(convertedData) && getPolygonCenter(convertedData, props.google),
      editedData: hasPath(isEditedMultiPolygon ? editedData?.flat() : editedData) && getPolygonCenter(
        isEditedMultiPolygon ? editedData.flat() : editedData,
        props.google
      ),
      boundaryData: hasPath(boundaryData) && getPolygonCenter(boundaryData, props.google),
      formattedData: hasPath(formattedData?.flat?.() ? formattedData.flat() : formattedData) &&
        getPolygonCenter(
          Array.isArray(formattedData?.[0]) && formattedData[0]?.[0]?.lat != null
            ? formattedData.flat()
            : formattedData,
          props.google
        ),
    };
  }, [convertedData, editedData, boundaryData, formattedData, props.google, isEditedMultiPolygon]);





  const handleMarkerClick = (marker) => {
    setActiveMarker(marker);
    setShowInfoWindow(true);
  };
  const [capturedMarkers, setCapturedMarkers] = useState([]);
  useEffect(() => {
    if (changeLayoutForReport) {
      const mapMarkers = getHotspotAreas.map(marker => ({
        id: marker.localityId,
        position: { lat: marker.latitude, lng: marker.longitude },
        onMouseover: () => handleMarkerClick(marker),
        onMouseout: () => setShowInfoWindow(false),
      }));
      setCapturedMarkers(mapMarkers);
    } else {
      setCapturedMarkers(getHotspotAreas?.map(marker => ({
        id: marker.localityId,
        position: { lat: marker.latitude, lng: marker.longitude },
        onMouseover: () => handleMarkerClick(marker),
        onMouseout: () => setShowInfoWindow(false),
      })));
    }
  }, [changeLayoutForReport, getHotspotAreas]);

  const roundToTwoDecimals = (num) => Math.round(num * 100) / 100;




  const indiaBounds = {
    north: 37.0841,
    south: 6.4627,
    east: 97.395,
    west: 68.17665,
  };

  const mapOptions = {
    restriction: {
      latLngBounds: indiaBounds, // Set boundary restrictions to India
      strictBounds: true,
    },
    fullscreenControl: false,
    clickableIcons: false,
    // Keep satellite/hybrid clearer for report + PDF captures
    styles: [
      { featureType: "poi", stylers: [{ visibility: "off" }] },
      { featureType: "transit", stylers: [{ visibility: "off" }] },
      {
        featureType: "road",
        elementType: "labels.icon",
        stylers: [{ visibility: "off" }],
      },
    ],
  };




  useEffect(() => {
    if (!props.bufferData) return;

    const geometry =
      props.bufferData.type === "FeatureCollection"
        ? props.bufferData?.features?.[0]?.geometry
        : props.bufferData.type === "Feature"
          ? props.bufferData?.geometry
          : null;

    if (!geometry?.coordinates) return;

    if (geometry.type === "MultiPolygon") {
      const parts = (geometry.coordinates || [])
        .map((polygon) =>
          polygon?.[0]?.map((coordPair) => ({
            lng: coordPair[0],
            lat: coordPair[1],
          }))
        )
        .filter((path) => path?.length);
      if (parts.length) {
        setNewBufferdata(parts.length === 1 ? parts[0] : parts);
      }
      return;
    }

    const coordinates = geometry.coordinates[0];
    if (coordinates) {
      setNewBufferdata(
        coordinates.map((coordPair) => ({
          lng: coordPair[0],
          lat: coordPair[1],
        }))
      );
    }
  }, [props.bufferData]);

  // A locality has no boundary polygon, so give the heatmap a rectangle covering the 5 km
  // grid cells that contain its checklists (same grid step as HeatMap.js).
  const localityHeatPaths = useMemo(() => {
    if (!selectedLocality) return null;
    const STEP = 0.045;
    const snap = (v) => parseFloat((Math.floor(v / STEP + 1e-9) * STEP).toFixed(3));
    let lats = [];
    let lngs = [];
    (completeListOfSpeciesGi || []).forEach((e) => {
      const la = Number(e.latitude);
      const lo = Number(e.longitude);
      if (Number.isFinite(la) && Number.isFinite(lo)) {
        lats.push(la);
        lngs.push(lo);
      }
    });
    if (!lats.length && localityPin) {
      lats = [Number(localityPin.lat)];
      lngs = [Number(localityPin.lng)];
    }
    if (!lats.length || lats.some((v) => !Number.isFinite(v))) return null;
    // tiny margin so the cell corners fall strictly inside (point-in-polygon is unreliable on edges)
    const EPS = 0.0005;
    const minLat = snap(Math.min(...lats)) - EPS;
    const minLng = snap(Math.min(...lngs)) - EPS;
    const maxLat = snap(Math.max(...lats)) + STEP + EPS;
    const maxLng = snap(Math.max(...lngs)) + STEP + EPS;
    return [
      { lat: minLat, lng: minLng },
      { lat: maxLat, lng: minLng },
      { lat: maxLat, lng: maxLng },
      { lat: minLat, lng: maxLng },
      { lat: minLat, lng: minLng },
    ];
  }, [selectedLocality, completeListOfSpeciesGi, localityPin]);

  const isLine = useMemo(() => {
    // Check newPolygon shape type OR GeoJSON type
    const type = props?.newPolygon?.shape || dataForMap?.features?.[0]?.geometry?.type || dataForMap?.geometry?.type;
    return type === "LineString" || type === "polyline" || type === "Line";
  }, [props?.newPolygon, dataForMap]);



  // const activePath = useMemo(() => {
  // const path = convertedData || editedData || boundaryData || formattedData || newBufferdata;
  //   if (!path || path.length === 0) return null;

  //   // CRITICAL: Polyline needs a flat array [{lat, lng}, ...]. 
  //   // If the data is nested [[{lat, lng}, ...]], we grab the first index.
  //   if (isLine) {
  //     return Array.isArray(path[0]) ? path.flat(2) : path;
  //   }
  //   return Array.isArray(path[0]) ? path : [path];

  // }, [convertedData, editedData, boundaryData, formattedData, newBufferdata, isLine]);



  return (
    <Fragment>
      <div style={{ backgroundColor: "#ffffff00" }}>
        <div ref={header} style={{ opacity: getCountByScientificName?.total !== undefined && completeListOfSpeciesFetchSuccessFully && isBarChartloaded ? 1 : 0.4 }}>
          <Card
            className={changeLayoutForReport && "p-8"}
            style={{ borderRadius: "0 0 0 0", backgroundColor: "#DAB830" }}
          >
            <div
              className={`${changeLayoutForReport && "p-8"
                }flex justify-center content-center items-center w-100`}
            >
              <Grid container spacing={3}>
                <Grid item xs className="flex justify-center">
                  <div>
                    <img
                      src={Logo}
                      alt="logo"
                      className="mb-0 h-[95px] w-[130px] sm:h-[120px] sm:w-[180px] sm:min-w-[180px] "

                      // className="mb-0 h-[120px] w-[180px] min-w-[120px] max-w-full object-contain"
                      style={{ color: "#fff" }}
                    />
                    <div className="mb-4">
                      <h1 className="myna-text">MYNA</h1>
                    </div>
                  </div>
                </Grid>
                <Grid item xs={8} className="flex xsm:justify-end sm:justify-end  lg:justify-center md:justify-center xlg:justify-center ">
                  <div className={` my-auto`}>
                    <div className="main-heading text-[1.1rem] md:text-2xl lg:text-2xl xlg:text-2xl xsm:text-right sm:text-right sm:pr-[18px] xsm:pr-[18px] break-words max-w-full">
                      {(localizedReportTitle || reportName)
                        ? `${t("report.birdsOf")} ${localizedReportTitle || reportName}`
                        : ""}
                    </div>
                    {selectedState !== "" && (
                      <div className="flex flex-col xsm:flex-col sm:flex-col md:flex-row lg:flex-row xl:flex-row justify-between sm:pr-[18px] xsm:pr-[18px] ">
                        <center className=" text-[1.1rem] md:text-2xl lg:text-2xl xlg:text-2xl font-sans text-white font-bold xsm:text-right sm:text-right">
                          {selectedState !== "" &&
                            `${t("report.stateLabel")}: ${displayState(selectedState, activeLang)}`}
                        </center>
                        <center className=" md:ml-20  text-[1.1rem] md:text-2xl lg:text-2xl xlg:text-2xl font-sans text-white font-bold text-right  xsm:text-right sm:text-right">
                          {selectedCounty !== "" &&
                            `${t("report.districtLabel")}: ${displayDistrict(selectedCounty, activeLang)}`}
                        </center>
                      </div>
                    )}
                  </div>
                </Grid>
                <Grid item xs>
                  <div className={`flex justify-end py-3 px-8 xsm:pr-[18px] `}>
                    <div
                      className={
                        "d-flex justify-content-endent-end"
                      }
                    >
                      {window.innerWidth < 768 &&

                        <div className="flex justify-end">
                          {startDate !== "" && (
                            <div className="flex justify-end mt-1 ">
                              <center className="text-[.9rem] md:text-2xl lg:text-2xl xlg:text-2xl  gandhi-family text-gray-100 pr-[18px]">
                                {startDate !== "" &&
                                  `${t("report.dates")} : ${dayjs(startDate).format("DD/MM/YYYY") + " "}–${" " + dayjs(endDate).format("DD/MM/YYYY")
                                  }`}
                              </center>
                            </div>
                          )}
                        </div>
                      }
                      <div className={`me-4 ${changeLayoutForReport ? "invisible" : ""}`} style={{ minWidth: 130 }}>
                        <LanguageSwitcher size="small" fullWidth compact />
                      </div>
                      <div className="me-4">
                        <Tooltip
                          title="Download"
                          className={changeLayoutForReport && "invisible"}
                          placement="top"
                          arrow
                          enterTouchDelay={0} // show immediately on tap
                          leaveTouchDelay={4000} // stays visible for 4s
                          PopperProps={{
                            modifiers: [
                              {
                                name: 'preventOverflow',
                                options: {
                                  boundary: 'viewport',
                                },
                              },
                            ],
                          }}
                        >
                          {getCountByScientificName?.total &&
                            <FileDownloadOutlinedIcon
                              onClick={() => handleDownloadClick(true)}
                              style={{ cursor: 'pointer' }}
                            />
                          }
                        </Tooltip>
                      </div>

                      <div>
                        <Tooltip
                          title="Close"
                          className={changeLayoutForReport ? "invisible" : undefined}
                          placement="top"
                          arrow
                          enterTouchDelay={0} // show immediately on tap
                          leaveTouchDelay={4000} // stays visible for 4s
                          PopperProps={{
                            modifiers: [
                              {
                                name: 'preventOverflow',
                                options: {
                                  boundary: 'viewport',
                                },
                              },
                            ],
                          }}
                        >
                          <CloseIcon
                            onClick={closeHandler}
                            style={{ cursor: 'pointer' }}
                          />
                        </Tooltip>
                      </div>

                    </div>
                  </div>
                </Grid>
              </Grid>
            </div>
            {window.innerWidth >= 768 &&
              <div className="flex justify-end">
                {startDate !== "" && (
                  <div className="flex justify-end mt-1 ">
                    <center className="text-[1.1rem] md:text-2xl lg:text-2xl xlg:text-2xl  gandhi-family text-gray-100 pr-[18px]">
                      {startDate !== "" &&
                        `${t("report.dates")} : ${dayjs(startDate).format("DD/MM/YYYY") + " "}–${" " + dayjs(endDate).format("DD/MM/YYYY")
                        }`}
                    </center>
                  </div>
                )}
              </div>
            }
          </Card>
        </div>
        {getCountByScientificName?.total !== undefined && completeListOfSpeciesFetchSuccessFully && isBarChartloaded ? (
          <div>
            <div
              ref={PrintScreen}
              style={{ backgroundColor: "#ffffff00" }}
              className="mt-10"
            >
              <div className="p-1 lg:px-8 mt-12 text-xs lg:text-base ">
                <div className=" text-center xsm:text-2xl sm:text-base md:text-4xl lg:text-4xl gandhi-family-bold lg:mb-14 lg:mt-4 md:mb-14 md:mt-4 mb-2 mt-1">
                  {t("report.speciesDetails")}
                </div>
                {getCountByScientificName?.total < 1 && (
                  <div className="text-center text-2xl font-sans font-bold my-4 text-red-500">
                    {t("report.noDataFound")}
                  </div>
                )}
                <div className="grid grid-cols-1 my-3 md:grid-cols-2 lg:grid-cols-3 px-16">
                  <WideCardForReport
                    url={{ label: null, url: null }}
                    description={t("highlights.totalDesc")}
                    dataValue={getCountByScientificName?.total}
                    icon={Group86}
                    heading={t("highlights.total")}
                  />
                  <WideCardForReport
                    url={{ label: null, url: null }}
                    description={t("highlights.migratoryDesc")}
                    dataValue={getCountByScientificName?.migrate}
                    icon={Layer_1}
                    heading={t("highlights.migratory")}
                  />
                  <WideCardForReport
                    url={{ label: "IUCN", url: "https://www.iucn.org/" }}
                    description={t("highlights.threatenedDesc")}
                    dataValue={getCountByScientificName?.iucnRedList}
                    icon={Group_26}
                    heading={t("highlights.threatened")}
                  />
                  <WideCardForReport
                    url={{
                      label: "State of India's Birds",
                      url: "https://www.stateofindiasbirds.in",
                    }}
                    description={t("highlights.highPriorityDesc")}
                    dataValue={getCountByScientificName?.soibHighPriority}
                    icon={whiteLogo}
                    heading={t("highlights.highPriority")}
                  />
                  <WideCardForReport
                    url={{
                      label: "Wild Life (Protection) Amendment Act (WLPA)",
                      url: "https://prsindia.org/files/bills_acts/acts_parliament/2022/The%20Wild%20Life%20(Protection)%20Amendment%20Act,%202022.pdf",
                    }}
                    description={t("highlights.scheduleIDesc")}
                    dataValue={getCountByScientificName?.scheduleI}
                    icon={Layer_2}
                    heading={t("highlights.scheduleI")}
                  />
                  <WideCardForReport
                    url={{ label: null, url: null }}
                    description={t("highlights.endemicDesc")}
                    dataValue={getCountByScientificName?.indiaEndemic}
                    icon={India}
                    heading={t("highlights.endemic")}
                  />
                </div>
                <div className=" lg:grid md:grid md:grid-cols-2 lg:grid-cols-3 sm:mt-0 sm:px-0 md:mt-20 md:px-24 lg:mt-20 lg:px-24 flex flex-col gap-4">
                  <Table2X2
                    changeLayoutForReport={changeLayoutForReport}
                    tableData={
                      getCountByScientificName?.soibConservationConcernSpecies
                    }
                    title={t("highlights.soibConservation")}
                    title2={t("highlights.species")}
                    tableKey="soib"
                  />
                  <Table2X2
                    changeLayoutForReport={changeLayoutForReport}
                    tableData={getCountByScientificName?.citesAppendixSpecies}
                    title={t("highlights.citesAppendix")}
                    title2={t("highlights.species")}
                    tableKey="cites"
                  />
                  <Table2X2
                    changeLayoutForReport={changeLayoutForReport}
                    tableData={getCountByScientificName?.cmsAppendixSpecies}
                    title={t("highlights.cmsAppendix")}
                    title2={t("highlights.species")}
                    tableKey="cms"
                  />
                </div>
                <div className="text-center xsm:text-2xl sm:text-2xl md:text-4xl lg:text-4xl xlg:text-6xl gandhi-family-bold my-20">
                  {t("report.iucnRedList")}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:my-8 md:my-8 lg:px-24 md:px-24 px-0 my-0">
                  <CustomStyleCards
                    changeLayoutForReport={changeLayoutForReport}
                    color={"#cc3333"}
                    avatar={CR_Logo}
                    heading={t("iucn.criticallyEndangered")}
                    value={
                      getCountByScientificName?.iucnRedListCategoriesCount
                        ? getCountByScientificName?.iucnRedListCategoriesCount[
                        "Critically Endangered"
                        ]
                        : 0
                    }
                  />
                  <CustomStyleCards
                    changeLayoutForReport={changeLayoutForReport}
                    color={"#cc6633"}
                    avatar={EN_Logo}
                    heading={t("iucn.endangered")}
                    value={
                      getCountByScientificName?.iucnRedListCategoriesCount
                        ? getCountByScientificName?.iucnRedListCategoriesCount[
                        "Endangered"
                        ]
                        : 0
                    }
                  />
                  <CustomStyleCards
                    changeLayoutForReport={changeLayoutForReport}
                    color={"#CC9900"}
                    avatar={VU_Logo}
                    heading={t("iucn.vulnerable")}
                    value={
                      getCountByScientificName?.iucnRedListCategoriesCount
                        ? getCountByScientificName?.iucnRedListCategoriesCount[
                        "Vulnerable"
                        ]
                        : 0
                    }
                  />
                  <CustomStyleCards
                    changeLayoutForReport={changeLayoutForReport}
                    color={"#006666"}
                    avatar={NT_Logo}
                    heading={t("iucn.nearThreatened")}
                    value={
                      getCountByScientificName?.iucnRedListCategoriesCount
                        ? getCountByScientificName?.iucnRedListCategoriesCount[
                        "Near Threatened"
                        ]
                        : 0
                    }
                  />
                </div>
              </div>
            </div>

            <div className="p-1 lg:px-8 mt-8 text-xs lg:text-base ">
              <div className={` mt-20 `}>
                <div className="">
                  <Card className="md:mx-5 lg:mx-40 mb-4">
                    <Table3XN
                      changeLayoutForReport={changeLayoutForReport}
                      heading={t("tables.soibHighPriority")}
                      tableData={getSoibConcernStatus}
                      title1={t("tables.species")}
                      title3={t("tables.frequencyOfReporting")}
                      title4={t("tables.yearOfLatestReport")}
                      tooltipFrequency={t("tables.frequencyTooltip")}
                      tooltipYear={t("tables.yearLatestTooltip")}
                      includesScientificName={false}
                    />
                  </Card>
                  <Card className="md:mx-5 lg:mx-40 mb-4">
                    <Table3XN
                      changeLayoutForReport={changeLayoutForReport}
                      heading={t("tables.iucnRedlistSpecies")}
                      tableData={getDataForIucnRedListTable}
                      title1={t("tables.species")}
                      title2={t("tables.iucnStatus")}
                      title3={t("tables.frequencyOfReporting")}
                      title4={t("tables.yearOfLatestReport")}
                      tooltipFrequency={t("tables.frequencyTooltip")}
                      tooltipYear={t("tables.yearLatestTooltip")}
                      includesScientificName={false}
                    />
                  </Card>

                  <Card className="md:mx-5 lg:mx-40 mb-4">
                    <Table3XN
                      changeLayoutForReport={changeLayoutForReport}
                      heading={t("tables.endemicSpecies")}
                      tableData={getDataForEndemicSpeciesTable}
                      title1={t("tables.species")}
                      title2={t("tables.endemicRegion")}
                      title3={t("tables.frequencyOfReporting")}
                      title4={t("tables.yearOfLatestReport")}
                      tooltipFrequency={t("tables.frequencyTooltip")}
                      tooltipYear={t("tables.yearLatestTooltip")}
                      includesScientificName={false}
                    />
                  </Card>
                  <Card className="md:mx-5 lg:mx-40 mb-4">
                    <Table3XN
                      changeLayoutForReport={changeLayoutForReport}
                      heading={t("tables.waterbirdCongregations")}
                      tableData={getDataForWaterbirdCongregation}
                      title1={t("tables.species")}
                      title2={t("tables.highestCount")}
                      title3={t("tables.onePercentBiogeographic")}
                      title4={t("tables.yearOfReport")}
                      tooltipBiogeographic={t("tables.biogeographicTooltip")}
                      tooltipYear={t("tables.yearReportTooltip")}
                      includesScientificName={true}
                    />
                  </Card>
                </div>
              </div>
            </div>



            <div className="p-1  lg:px-8 mt-12 text-xs lg:text-base">
              <div className="" ref={mostCommonSpeciesDiv}>
                <ProgressChart
                  getMostCommonSpeciesData={getMostCommonSpeciesData}
                  changeLayoutForReport={changeLayoutForReport}
                />
              </div>
            </div>
            <div ref={seasonalChartDiv} className="p-1 lg:px-8 mt-12 text-xs lg:text-base">
              {getSeasonalChartData && getSeasonalChartData.length > 0 && (
                <div className="text-center xsm:text-2xl sm:text-2xl md:text-4xl lg:text-4xl xlg:text-6xl gandhi-family-bold my-0 md:my-10 p-4 flex justify-center">
                  {t("report.seasonalChart")}
                  {!changeLayoutForReport && (
                    <Tooltip
                      title={t("tables.seasonalTooltip")}
                      placement="top"
                      arrow
                      enterTouchDelay={0} // show immediately on tap
                      leaveTouchDelay={4000} // stays visible for 4s
                      PopperProps={{
                        modifiers: [
                          {
                            name: 'preventOverflow',
                            options: {
                              boundary: 'viewport',
                            },
                          },
                        ],
                      }}
                    >
                      <InformationCircleIcon className="cursor-help ms-1 text-yellow-500 h-7 w-7" />
                    </Tooltip>
                  )}
                </div>
              )}
              {getSeasonalChartData && getSeasonalChartData.length > 0 && (
                <div className="">
                  <SeasonalChart
                    changeLayoutForReport={changeLayoutForReport}
                    getSeasonalChartData={getSeasonalChartData}
                  />
                </div>
              )}
            </div>

            <div className="mb-16 py-4 sm:px-0 lg:px-10 md:px-0" style={{ height: "70vh" }}>
              <div className="p-2 grid grid-cols-1 md:grid-cols-3  mx-0 md:mx-20 lg:mx-20 mb-16" style={{ height: "70vh" }}>
                <div
                  className="col-span-2 relative overflow-hidden"
                  ref={otherScreen}
                  style={{
                    height: changeLayoutForReport ? "72vh" : "58vh",
                    width: window.innerWidth < 768 ? "90vw" : "58vw",
                    background: "#000",
                  }}
                >
                  {!changeLayoutForReport && (
                    <BaseLayerToggle
                      value={mapBaseLayer}
                      onChange={setMapBaseLayer}
                      style={{ position: "absolute", top: 8, left: 8, zIndex: 1100 }}
                    />
                  )}
                  {area != null && (
                    <div
                      style={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        zIndex: 1100,
                        background: "rgba(255, 255, 255, 0.95)",
                        color: "#111827",
                        padding: "4px 8px",
                        borderRadius: 2,
                        boxShadow: "0 1px 3px rgba(0,0,0,0.28)",
                        fontSize: changeLayoutForReport ? 12 : 11,
                        lineHeight: 1,
                        letterSpacing: 0,
                        fontFamily: "Arial, Helvetica, sans-serif",
                        fontWeight: 700,
                        pointerEvents: "none",
                        maxWidth: "72%",
                        textAlign: "right",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {t("report.area")}: {parseFloat(roundToTwoDecimals(area))} km²
                      {props.bufferArea > 0 ? `  ·  ${t("report.buffer")}: ${props.bufferArea} km` : ""}
                    </div>
                  )}
                  <MapScaleBar
                    map={reportMapInstance}
                    style={{ bottom: 8, left: 8, top: "auto" }}
                  />

                  <Map
                    ref={mapRef}
                    style={{
                      height: "100%",
                      width: "100%",
                    }}
                    google={props.google}
                    mapType={mapBaseLayer}
                    mapTypeControl={false}
                    scaleControl={false}
                    streetViewControl={false}
                    panControl={false}
                    rotateControl={false}
                    fullscreenControl={false}
                    zoom={selectedLocality ? 12 : 7}
                    onReady={onReportMapReady}
                    initialCenter={
                      (localityPin && {
                        lat: localityPin.lat,
                        lng: localityPin.lng,
                      }) ||
                      MemoizedPolygonCenter.newBufferdata ||
                      MemoizedPolygonCenter.editedData ||
                      (showDistrictBoundary && MemoizedPolygonCenter.boundaryData) ||
                      (showDistrictBoundary && MemoizedPolygonCenter.formattedData) ||
                      (getHotspotAreas?.[0] && {
                        lat: getHotspotAreas[0].latitude,
                        lng: getHotspotAreas[0].longitude,
                      }) ||
                      { lat: 25.21, lng: 79.32 }
                    }
                    options={mapOptions}
                  >
                    {/* 1. RENDER THE BUFFERED AREA (Always a Polygon because a buffer is an area) */}


                    {/* Geography district/state outline is drawn via map.data
                        in drawGeographyBoundaryOnMap (more reliable than JSX Polygon). */}

                    {/* Uploaded / drawn shapes */}
                    {((!uploadedMultiPolygonPaths && hasPath(convertedData)) ||
                      (!isEditedMultiPolygon && hasPath(editedData))) && (
                      isLine ? (
                        <Polyline
                          path={convertedData || editedData}
                          strokeColor="#2563EB"
                          strokeOpacity={1.0}
                          strokeWeight={2.5}
                          zIndex={150}
                        />
                      ) : (
                        <Polygon
                          paths={convertedData || editedData}
                          strokeColor="#2563EB"
                          strokeOpacity={1.0}
                          strokeWeight={2.5}
                          fillOpacity={0.08}
                          fillColor="#2563EB"
                          zIndex={150}
                        />
                      )
                    )}

                    {uploadedMultiPolygonPaths?.length > 0 &&
                      uploadedMultiPolygonPaths.map((polygonPath, index) => (
                        <Polygon
                          key={`uploaded-multi-polygon-${index}`}
                          paths={polygonPath}
                          strokeColor="#2563EB"
                          strokeOpacity={1.0}
                          strokeWeight={2.5}
                          fillOpacity={0.08}
                          fillColor="#2563EB"
                          zIndex={150}
                        />
                      ))}

                    {newBufferdata &&
                      (Array.isArray(newBufferdata[0]) && newBufferdata[0]?.[0]?.lat != null
                        ? newBufferdata
                        : [newBufferdata]
                      ).map((bufferPath, index) => (
                        <Polygon
                          key={`buffered-area-display-${index}`}
                          paths={bufferPath}
                          strokeColor="#4F9BC0"
                          strokeOpacity={0.8}
                          strokeWeight={2}
                          fillColor="#4F9BC0"
                          fillOpacity={0.3}
                          zIndex={151}
                        />
                      ))}

                    {/* 4. MARKERS AND INFOWINDOWS */}
                    {(capturedMarkers?.length > 0 ? capturedMarkers : getHotspotAreas).map((marker) => (
                      <Marker
                        key={marker.id || marker.localityId}
                        position={marker.position || { lat: marker.latitude, lng: marker.longitude }}
                        onMouseover={marker.onMouseover || (() => handleMarkerClick(marker))}
                      />
                    ))}

                    {getHotspotAreas && activeMarker && (
                      <InfoWindow
                        position={{ lat: activeMarker.latitude, lng: activeMarker.longitude }}
                        visible={showInfoWindow}
                        onClose={() => setShowInfoWindow(false)}
                      >
                        <div>
                          <p>{activeMarker.locality}</p>
                        </div>
                      </InfoWindow>
                    )}
                  </Map>
                </div>
                <div className="ml-2 mt-8 md:mt-0 ">
                  {" "}
                  <TableCard tabledata={getHotspotAreas} />
                </div>
              </div>
            </div>

            {showHeatMap &&
              <div class='pr-0 pl-0 xsm:pr-[10px] sm:pr-[10px] xsm:pl-[10px] sm:pl-[10px]' style={{ display: polygonsCount < 1 || area <= 500 ? "block" : "block" }}>
                <div ref={heatmapRef} className=' mt-[40rem] sm:mt-[27rem] md:mt-0 lg:mt-0 flex flex-col justify-center items-center relative'>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
                    <h2 className="text-center xsm:text-2xl sm:text-lg md:text-6xl lg:text-6xl gandhi-family-bold my-10 p-4 flex justify-center" style={{ margin: 0, fontSize: "24px" }}>{t("report.heatmap")}</h2>
                    <Tooltip
                      title="Intensity of the colour of a grid is proportional to the number of complete checklists from that grid"
                      placement="top"
                      arrow
                      enterTouchDelay={0} // show immediately on tap
                      leaveTouchDelay={4000} // stays visible for 4s
                      PopperProps={{
                        modifiers: [
                          {
                            name: 'preventOverflow',
                            options: {
                              boundary: 'viewport',
                            },
                          },
                        ],
                      }}
                    >
                      <InformationCircleIcon className="cursor-help ms-1 text-yellow-500 h-7 w-7" />
                    </Tooltip>
                  </div>
                  <CustomHeatMap
                    sethighestNumber={sethighestNumber}
                    mapZoomOut={mapZoomOut}
                    isLine={isLine}
                    area={area}
                    className="md:absolute lg:absolute"
                    onMapReady={onMapReady}
                    isPolygon={editedData ? true : false}
                    stateName={stateName}
                    paths={
                      (selectedLocality && localityHeatPaths) ||
                      (showDistrictBoundary &&
                        (boundaryData || boundaryMultiPolygonPaths)) ||
                      (isEditedMultiPolygon ? null : editedData) ||
                      uploadedMultiPolygonPaths ||
                      convertedData ||
                      newBufferdata ||
                      formattedData
                    }
                    setPolygonsCount={setPolygonsCount}
                    bufferData={props.bufferData}
                    orgPolyCoords={props.orgPolyCoords}
                    mapBoundary={
                      (showDistrictBoundary &&
                        (boundaryData || boundaryMultiPolygonPaths)) ||
                      uploadedMultiPolygonPaths ||
                      convertedData ||
                      (isEditedMultiPolygon ? null : editedData) ||
                      formattedData
                    }
                    newPolygon={props.newPolygon}
                    bufferArea={props.bufferArea}
                    mapBaseLayer={mapBaseLayer}
                    onMapBaseLayerChange={setMapBaseLayer}
                    hideBaseLayerToggle={changeLayoutForReport}
                    zoom={selectedLocality ? 12 : undefined}
                    onMapInstance={(map) => {
                      heatMapInstanceRef.current = map;
                    }}
                  />
                  <div>
                    <div className="bottom-0 left-0 w-full flex justify-center items-center bg-white mt-[10px]">
                      <div className="flex items-center mx-1 md:mx-2 lg:mx-2 xlg:mx-2">
                        <div className="  w-4 h-4 md:w-8 md:h-8 lg:w-8 lg:h-8 xlg:w-8 xlg:h-8 bg-[#562377] border border-black mr-2"></div>
                        <span className="text-xs">{'>= 70'}</span>
                      </div>
                      <div className="flex items-center mx-1 md:mx-2 lg:mx-2 xlg:mx-2">
                        <div className="w-4 h-4 md:w-8 md:h-8 lg:w-8 lg:h-8 xlg:w-8 xlg:h-8 bg-[#3949ab] border border-black mr-2"></div>
                        <span className="text-xs">{'30 - 69'}</span>
                      </div>
                      <div className="flex items-center mx-1 md:mx-2 lg:mx-2 xlg:mx-2">
                        <div className="w-4 h-4 md:w-8 md:h-8 lg:w-8 lg:h-8 xlg:w-8 xlg:h-8 bg-[#5c6bc0] border border-black mr-2"></div>
                        <span className="text-xs">{'10 - 29'}</span>
                      </div>
                      <div className="flex items-center mx-1 md:mx-2 lg:mx-2 xlg:mx-2">
                        <div className="w-4 h-4 md:w-8 md:h-8 lg:w-8 lg:h-8 xlg:w-8 xlg:h-8 bg-[#7986cb] border border-black mr-2"></div>
                        <span className="text-xs">{'3 - 9'}</span>
                      </div>
                      <div className="flex items-center mx-1 md:mx-2 lg:mx-2 xlg:mx-2">
                        <div className="w-4 h-4 md:w-8 md:h-8 lg:w-8 lg:h-8 xlg:w-8 xlg:h-8 bg-[#c5cae9] border border-black mr-2"></div>
                        <span className="text-xs">{'1 - 2'}</span>
                      </div>
                      <div className="flex items-center mx-1 md:mx-2 lg:mx-2 xlg:mx-2">
                        <div className="w-4 h-4 md:w-8 md:h-8 lg:w-8 lg:h-8 xlg:w-8 xlg:h-8 bg-[#FFFFFF] border border-black mr-2"></div>
                        <span className="text-xs">{'0'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-center text-3xl  gandhi-family text-[20px]  mt-[5px]">
                    {t("report.percentageOfCompleteLists", { total: highestNumber })}
                  </div>
                </div>
              </div>
            }


            <div ref={chartRef} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', transform: 'translateY(48px)', marginTop: !showHeatMap && getSeasonalChartData.length > 0 ? '28rem' : '6 rem', marginBottom: '6rem' }}>
              <Chart mapZoomOut={mapZoomOut} />
            </div>

            <div className="p-1 lg:px-8 mt-8 text-xs lg:text-base mb-4">
              <Card className="md:mx-5 lg:mx-40">
                <div>
                  <CompleteListOfSpecies
                    completeListOfSpecies={completeListOfSpecies}
                  />
                </div>
              </Card>
            </div>
            <div className="p-1 lg:px-8 mt-8 text-xs lg:text-base lg:max-w-4xl mx-auto mb-4">
              <Card className="">
                <div>
                  <TableForEffortVariables
                    heading={t("contributions.heading")}
                    effortDetails={getEffortDetails}
                  />
                </div>
              </Card>
            </div>
          </div>
        ) : (
          <ReoprtSkeleton />
        )}
      </div>


      <div className={"grid grid-cols-2  py-3 px-8"}>
        <div className="text-left"> </div>

        <div className="px-4 text-right gandhi-family">
          <button
            disabled={getCountByScientificName?.total ? false : true}
            onClick={() => {
              // handleZoomChange();
              setChangeLayoutForReport(true);
            }}
            className=" min-w-[145px] text-right mt-4  px-4 py-2 bg-white-50 outline-none border border-indigo-100 rounded text-indigo-500 font-medium hover:bg-[#DAB830] hover:text-white transition-colors duration-200"
          >
            {pdfDownloadStatus}
          </button>
        </div>
      </div>

      <div
        className={`top-0 transition-all ease-linear duration-100  bg-[#2e7d32] h-[10px] ${downloadPdfProgress[pdfDownloadStatus]}`}
      ></div>

      <div
        ref={footer}
        className={`lmd:grid  grid-cols-3  text-gray-100 p-3 break-normal font-sans bg-[#9A7269] ${changeLayoutForReport && "pb-5"
          }`}
      >
        <div className="col-span-2 text-center md:text-right lg:text-right xlg:text-right lmd:me-4 gandhi-family">
          {t("report.generatedFrom", { date: formattedDate })}
        </div>
        <div
          className={`${changeLayoutForReport && "invisible"
            } font-medium gandhi-family text-center md:text-right lg:right xlg:right break-normal`}
        >
          Developed by{" "}
          <a
            style={{ textDecoration: "none" }}
            className="text-[#dbb931]"
            target="_blank"
            href="https://www.alphanzo.io"
          >
            Alphanzo Technology Pvt Ltd
          </a>
        </div>
      </div>
    </Fragment>
  );
}

const mapStateToProps = (state) => {
  return {
    getCountByScientificName: state?.UserReducer?.getCountByScientificName,
    getDataForIucnRedListTable: state?.UserReducer?.getDataForIucnRedListTable,
    getMostCommonSpeciesData: state?.UserReducer?.getMostCommonSpeciesData,
    getSeasonalChartData: state?.UserReducer?.getSeasonalChartData,
    getHotspotAreas: state?.UserReducer?.getHotspotAreas,
    completeListOfSpecies: state?.UserReducer?.completeListOfSpecies,
    getDataForEndemicSpeciesTable:
      state?.UserReducer?.getDataForEndemicSpeciesTable,
    getDataForWaterbirdCongregation:
      state?.UserReducer?.getDataForWaterbirdCongregation,
    getEffortDetails: state?.UserReducer?.getEffortDetails,
    getSoibConcernStatus: state?.UserReducer?.getSoibConcernStatus,
    completeListOfSpeciesFetchSuccessFully: state?.UserReducer?.completeListOfSpeciesFetchSuccess,
  };
};

export default connect(mapStateToProps, {
  RESET_ALL_DATA,
})(GoogleApiWrapper({
  apiKey: process.env.REACT_APP_API_KEY
})(Report));