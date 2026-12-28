import * as React from "react";
import PropTypes from "prop-types";
import { toast, ToastContainer } from "react-toastify";
import togeojson from "togeojson";
import { Stack } from "@mui/system";
import Datepicker from "../datepicker/Datepicker";
import shp from "shpjs";
import Reportmap from "./Reportmap";
import logo from "../../assets/images/blackLog.png";
import axios from "axios";
import {
  Button,
  IconButton,
  MenuItem,
  Menu,
  FormControl,
  InputLabel,
  Select,
  Typography,
  Drawer,
  CssBaseline,
  Box,
  TextField,
} from "@mui/material";
import Tooltip from "@mui/material/Tooltip";
import AttachFile from "@mui/icons-material/AttachFile";
import MenuIcon from "@mui/icons-material/Menu";
import Toolbar from "@mui/material/Toolbar";
import AppBar from "@mui/material/AppBar";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Report from "./Report";
import Map from "./HMap";
import { AiOutlineFileText } from "react-icons/ai";
import kmlFileIcon from "../../../src/assets/images/kml.png";
import { VscJson } from "react-icons/vsc";
import "react-toastify/dist/ReactToastify.css";
import LanguageSwitcher from "../LanguageSwitcher";
import {
  displayState,
  displayDistrict,
  displayLocality,
} from "../../i18n/reportLabels";
import { normalizeLanguage } from "../../i18n";
import {
  GET_COUNT_BY_SCIENTIFIC_NAME,
  GET_DATA_FOR_ENDEMIC_SPECIES_TABLE,
  GET_DATA_FOR_IUCN_REDLIST_TABLE,
  GET_LOCATION_BY_STATE_AND_COUNTY,
  GET_WATERBIRD_CONGREGATION_DATA,
  GET_MOST_COMMON_SPECIES_DATA,
  GET_SEASONAL_CHAT_DATA,
  GET_HOTSPOT_AREAS,
  GET_COMPLETE_LIST_OF_SPECIES,
  GET_ALL_EFFORT_DETAILS,
  GET_SOIB_CONCERN_STATUS,
  GET_COMPLETE_LIST_OF_SPECIES_GI,
  GET_ALL_YEARS_COUNT
} from "../../redux/action";
import { connect } from "react-redux";
import { useEffect } from "react";
import "./style.css";
import InstructionModal from "./InstructionModal";
import { Link } from "react-router-dom";
import { CloseOutlined } from "@mui/icons-material";
import { district, statesList } from "./staticLists/staticLists";
import {
  createTrack,
  buildDefaultReportName,
  normalizeUploadedGeojson,
  REPORT_NAME_MAX_LENGTH,
} from "./helpers/helperFunctions";
import dayjs from 'dayjs';
import { getAreaOfPolygon } from 'geolib';
import { open, openDbf, openShp, read } from 'shapefile';
import api from "../../redux/api";
import { useRef } from 'react';
import { useDrawing } from "./contexts/Mapcontext";


const drawerWidth = 360;
const windowWidth = window.innerWidth;
function Main(props) {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
  const {
    GET_COUNT_BY_SCIENTIFIC_NAME,
    GET_DATA_FOR_IUCN_REDLIST_TABLE,
    GET_DATA_FOR_ENDEMIC_SPECIES_TABLE,
    GET_MOST_COMMON_SPECIES_DATA,
    GET_SEASONAL_CHAT_DATA,
    GET_HOTSPOT_AREAS,
    GET_COMPLETE_LIST_OF_SPECIES,
    GET_WATERBIRD_CONGREGATION_DATA,
    GET_ALL_EFFORT_DETAILS,
    GET_SOIB_CONCERN_STATUS,
    GET_COMPLETE_LIST_OF_SPECIES_GI,
    GET_ALL_YEARS_COUNT
  } = props;
  const generateFileName = (name) => {
    const alias = name.split(".");
    if (name.length > 17) {
      const formattedName =
        alias[0].slice(0, 12) + "..." + alias[alias.length - 1];
      return formattedName;
    }
    return name;
  };

  const formatDateToMMDDYYYY = (date) => {
    return dayjs(date).format('MM-DD-YYYY');
  };

  const removeFile = () => {
    setUploadedgeojson(null);
    setUploadedFileName(null);
    setUploadedSourceFileName(null);
    setReportNameTouched(false);
    hiddenGeojsonInput.current.value = "";
    hiddenShapefileInput.current.value = "";
    handleKmlFileInput.current.value = "";
  };
  const [reportName, setReportName] = useState("");
  const [reportNameTouched, setReportNameTouched] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState(null);
  const [uploadedSourceFileName, setUploadedSourceFileName] = useState(null);
  const [mediumForReport, setMediumForReport] = useState(null);
  const [geoJson, setGeoJson] = useState(null);
  const [Finaldata, setFinaldata] = useState([]);
  const [selectedState, setSelectedState] = useState("");
  const [selectedCounty, setSelectedCounty] = useState("");
  const [selectedLocality, setSelectedLocality] = useState("");
  const [showGeographySign, setShowGeographySign] = useState(false);
  const [showUploadFileComponent, setShowUploadFileComponent] = useState(false);
  const [newPolygon, setNewPolygon] = useState(null);
  const [anchorEl, setAnchorEl] = useState(null);
  const [showInstructionModal, setShowInstructionModal] = useState(false);
  const [isZoomRequired, setIsZoomRequired] = useState(true);
  const [districtList, setDistrictList] = useState([]);
  const [localitiesList, setLocalitiesList] = useState([]);
  const [editedData, setEditedData] = useState(null);
  const [value, setValue] = useState("1900-01-01");
  const [value2, setValue2] = useState(dayjs(process.env.REACT_APP_END_DATE || '2026-03-31'));
  const [showdate, setShowdate] = useState(true);
  const [area, setArea] = useState(null)
  const [boundary, setBoundary] = useState(null);
  const [stateBoundary, setStateBoundary] = useState(null);
  // const [districtBoundary, setDistrictBoundary] = useState(null);
  const [localityPin, setLocalityPin] = useState(null);
  const [isStateData, setIsStateData] = useState(false);
  const [statesJsonData,setStatesJsonData] = useState({});
  const [districtJsonData,setDistrictJsonData] = useState({});
  const { setStartPolygonDrawing } = useDrawing();
  const [bufferData, setBufferData] = useState(null);
  const [orgPolyCoords, setOrgPolyCoords] = useState(null);
  const [bufferArea, setBufferArea] = useState(0);
  
  const handleMouseLeave = () => {
    setAnchorEl(null);
  };
  const handleShowUploadFileComponent = (payload) => {
    handleGeographyClick("Upload Button");
    setShowUploadFileComponent(payload);
  };
// console.log('uploadedFileNameuploadedFileName',uploadedFileName);
  const [showHeatmap, setShowHeatmap] = useState(false);

  const [showreport, setShowreport] = useState(false);

  const handleSelectState = (e) => {
    setBoundary(null)
    setLocalityPin(null)
    setSelectedState(e.target.value);
    setSelectedCounty("");

    setSelectedLocality("");
    setReportNameTouched(false);
    const filteredState = district.find(
      (item) => item.state === e.target.value
    );
    setDistrictList(filteredState.districts);
  };


  // console.log('selectedState',selectedState)

  const handleSelectCounty = (e) => {
    setBoundary(null)
    setLocalityPin(null)
    setSelectedLocality("");
    setMediumForReport("districtR")
    const district = districtList.find(
      (item) => item.district === e.target.value
    );
    const localities = district.localities;
    setLocalitiesList(localities);
    setSelectedCounty(e.target.value);
    setReportNameTouched(false);
  };

  const handleLocalitySelect = async (e) => {
    const locality = e.target.value;
    setMediumForReport("localityR")
    setSelectedLocality(locality);
    setReportNameTouched(false);
    setLocalityPin(null);

    if (!locality || !selectedState || !selectedCounty) {
      return;
    }

    try {
      const response = await api.get("users/locality_coords", {
        params: {
          state: selectedState,
          county: selectedCounty,
          locality,
        },
      });
      const { latitude, longitude, localityId } = response.data || {};
      if (latitude == null || longitude == null) {
        return;
      }
      setLocalityPin({
        lat: Number(latitude),
        lng: Number(longitude),
        name: locality,
        localityId,
      });
    } catch (error) {
      console.error("Error fetching locality coordinates:", error);
      setLocalityPin(null);
    }
  };
  const sortAlphabetically = (array, origin) => {
    try {
      if (origin === "district") {
        array.sort((a, b) => a.district.localeCompare(b.district));
        return array;
      }
      return array.sort();
    } catch {
      return array;
    }
  };

  const hiddenGeojsonInput = React.useRef();
  const hiddenShapefileInput = React.useRef();
  const handleKmlFileInput = React.useRef();

  const [uploadedgeojson, setUploadedgeojson] = React.useState(null);
  const { window } = props;
  const [mobileOpen, setMobileOpen] = React.useState(false);
  // const mapRef = useRef();


  useEffect(() => {
      if (windowWidth<= 768) {
        setMobileOpen(true);
      }
  }, []);
  
  
  const handleDrawerToggle = () => {
    
    setMobileOpen(!mobileOpen);
   
    if(!selectedState && !uploadedgeojson){
      setStartPolygonDrawing(true)
    }
  };
  // console.log('uploadedgeojson',uploadedgeojson);

  const formattedStartDate = formatDateToMMDDYYYY(value);
  const formattedEndDate = formatDateToMMDDYYYY(value2);

  const handleSubmit = (event) => {
    event.preventDefault();
    createTrack(mediumForReport)
    if (uploadedgeojson === null && selectedState === "" && !newPolygon) {
      toast.error(
        "Please Upload Area or Select Geography to Generate the Report"
      );
      return;
    }
    if (selectedState !== "") {
      if (selectedCounty === "") {
        toast.error("District is required");
        return;
      }
    }
    const resolvedReportName =
      reportName?.trim() ||
      buildDefaultReportName({
        uploadedSourceFileName,
        selectedState,
        selectedCounty,
        selectedLocality,
        newPolygon,
        startDate: value,
        endDate: value2,
      });

    if (!resolvedReportName) {
      toast.error("Report Name is required to Generate the Report");
      return;
    }
    if (resolvedReportName.length > REPORT_NAME_MAX_LENGTH) {
      toast.error(
        `Report Name Should be less than ${REPORT_NAME_MAX_LENGTH} characters including spaces`
      );
      return;
    }
    setReportName(resolvedReportName);
    let formData = new FormData();
    formData.append("file", geoJson);
    formData.append("start", value);
    formData.append("end", value2);

    setShowreport(true);
    GET_COUNT_BY_SCIENTIFIC_NAME(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_DATA_FOR_IUCN_REDLIST_TABLE(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_DATA_FOR_ENDEMIC_SPECIES_TABLE(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_MOST_COMMON_SPECIES_DATA(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_WATERBIRD_CONGREGATION_DATA(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_SEASONAL_CHAT_DATA(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_HOTSPOT_AREAS(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_COMPLETE_LIST_OF_SPECIES(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_COMPLETE_LIST_OF_SPECIES_GI(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_ALL_EFFORT_DETAILS(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );

    GET_SOIB_CONCERN_STATUS(
      uploadedgeojson || newPolygon
        ? formData
        : {
          state: selectedState,
          county: selectedCounty,
          locality: selectedLocality,
          start: value,
          end: value2,
        },
      uploadedgeojson || newPolygon ? true : false,
      formattedStartDate,
      formattedEndDate
    );
    GET_ALL_YEARS_COUNT(
      uploadedgeojson || newPolygon
      ? formData
      : {
        state: selectedState,
        county: selectedCounty,
        locality: selectedLocality,
        start: value,
        end: value2,
      },
    uploadedgeojson || newPolygon ? true : false,
    formattedStartDate,
    formattedEndDate
    );
  };


  const handleZipFile = (e) => {
    try {
      handleMouseLeave();
      setMediumForReport("zipR")
      setEditedData(null)
      setShowGeographySign(false);
      setUploadedgeojson(null);
      const reader = new FileReader();
      const file = e.target.files[0];
      const compactFileName = generateFileName(file?.name);
      if (file?.name.slice(-3) === "zip") {
        reader.readAsArrayBuffer(file);
        reader.onload = function (buffer) {
          shp(buffer.target.result).then(function (data) {
            if (data) {
              const normalized = normalizeUploadedGeojson(data);
              setUploadedgeojson(normalized);
              setIsZoomRequired(true);
              setUploadedFileName(compactFileName);
              setUploadedSourceFileName(file?.name || null);
              setReportNameTouched(false);
              setMobileOpen(false);
              const blob = new Blob([JSON.stringify(normalized)], {
                type: "application/json",
              });
              setGeoJson(blob);
            } else {
              toast.error("No data in file");
              return;
            }
          });
        };
      } else {
        toast("Please Select Shape file in zip format only");
      }
    } catch (error) {
      console.log(error);
    }
  };
  const handleKmlFile = async (e) => {
    setMediumForReport("kmlR")
    setEditedData(null)
    setShowGeographySign(false);
    handleMouseLeave();
    setUploadedgeojson(null);
    const file = e.target.files[0];
    const compactFileName = generateFileName(file?.name);
    if (file?.name.slice(-3) === "kml") {
      const text = await file.text();
      const kml = new DOMParser().parseFromString(text, "text/xml");
      const geojson = togeojson.kml(kml);
      if (geojson) {
        const normalized = normalizeUploadedGeojson(geojson);
        setUploadedgeojson(normalized);
        setIsZoomRequired(true);
        setUploadedFileName(compactFileName);
        setUploadedSourceFileName(file?.name || null);
        setReportNameTouched(false);
        setMobileOpen(false);
        const blob = new Blob([JSON.stringify(normalized)], {
          type: "application/json",
        });
        setGeoJson(blob);
      } else {
        toast.error("No data in file");
        return;
      }
    } else {
      toast("Please Select KML format only");
    }
  };
  const handleGeographyClick = (emitter) => {
    setUploadedFileName(null);
    setUploadedSourceFileName(null);
        setBoundary(null);
        setLocalityPin(null);
    // setDistrictJsonData(null);
    // setDistrictJsonData(null);
    //  setSelectedState("");
    //   setSelectedCounty("");
    //   setSelectedLocality("");
    if (showGeographySign) {
      setSelectedState("");
      setSelectedCounty("");
      setSelectedLocality("");
      setReportNameTouched(false);
    }
    if (emitter === "Geography Button") {
      setShowUploadFileComponent(false);
      setShowGeographySign(!showGeographySign);
    } else {
      setShowGeographySign(false);
    }
  };
  const handleGeoFile = (e) => {
    setMediumForReport("jsonR")
    setShowGeographySign(false);
    handleMouseLeave();
    setUploadedgeojson(null);
    setEditedData(null)
    setGeoJson(e.target.files[0]);
    const reader = new FileReader();
    const file = e.target.files[0];
    const compactFileName = generateFileName(file?.name);

    if (file?.name.slice(-4) === "json") {
      reader.readAsText(e.target.files[0], "UTF-8");
      reader.onload = (e) => {
        try {
          const result = JSON.parse(e.target.result);
          if (result) {
            const normalized = normalizeUploadedGeojson(result);
            setUploadedgeojson(normalized);
            setGeoJson(
              new Blob([JSON.stringify(normalized)], {
                type: "application/json",
              })
            );
          } else {
            toast.error("No Data in file");
            return;
          }
          setIsZoomRequired(true);
          setUploadedFileName(compactFileName);
          setUploadedSourceFileName(file?.name || null);
          setReportNameTouched(false);
          setMobileOpen(false);
        } catch (err) {
          console.error("Error parsing GeoJSON file:", err);
          setUploadedgeojson(null);
          setGeoJson(null);
          setUploadedFileName(null);
          setUploadedSourceFileName(null);
          if (hiddenGeojsonInput.current) {
            hiddenGeojsonInput.current.value = "";
          }
          toast.error(err?.message || "Invalid or unsupported GeoJSON file.");
        }
      };
    } else {
      toast("Please Select Geojson file only");
    }
  };
  const handleSetNewPolygon = (polygon) => {
    setNewPolygon(polygon);
    setReportNameTouched(false);
    if (polygon) {
      setUploadedSourceFileName(null);
    }
  };

  // Auto-fill report name from file / geography / polygon + date range
  useEffect(() => {
    if (reportNameTouched) return;
    const nextName = buildDefaultReportName({
      uploadedSourceFileName,
      selectedState,
      selectedCounty,
      selectedLocality,
      newPolygon,
      startDate: value,
      endDate: value2,
    });
    setReportName(nextName);
  }, [
    uploadedSourceFileName,
    selectedState,
    selectedCounty,
    selectedLocality,
    newPolygon,
    value,
    value2,
    reportNameTouched,
  ]);

  useEffect(() => {
    const isUserNew = localStorage.getItem("isUserNew");
    if (isUserNew && windowWidth > 500) {
      return;
    } else {
      setShowInstructionModal(true);
    }
  }, []);


  useEffect(() => {
    const getData = async () => {
      try {
        const response = await api.get('users/geojson/states', {
          params: {
            state: selectedState
          }
        });
        // console.log(response.data);
        setStatesJsonData(response.data);
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };
  
    if (selectedState) {
      getData();
    }
  }, [selectedState]);

  useEffect(() => {
    const getData = async () => {
      try {
        const response =  await api.get('users/geojson/districts', {
          params: {
            county: selectedCounty,
            state: selectedState
          }
        });
        // console.log(response.data);
        setDistrictJsonData(response.data);
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };
    if (selectedCounty) {
      getData();
    }
  }, [selectedCounty]);

//  console.log('statesJsonData',statesJsonData)


  useEffect(() => {
    try {
      if (selectedState && statesJsonData && Object.keys(statesJsonData).length > 0) {
        // Never let a late state response overwrite an already-selected district
        // boundary — that left the report map with Bihar's outline while zoomed
        // into Madhepura (blue district line gone from the viewport).
        if (selectedCounty) {
          return;
        }
        setIsStateData(true);
        setBoundary({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: statesJsonData.properties,
              geometry: statesJsonData.geometry,
            },
          ],
        });
      }
    } catch (error) {
      console.error('Error processing state boundary:', error);
    }
  }, [statesJsonData, selectedState, selectedCounty]);


  useEffect(() => {
    try {
      if (selectedCounty && districtJsonData && Object.keys(districtJsonData).length > 0) {
        setIsStateData(false);
        let totalArea = 0;

        if (districtJsonData.properties.AREA != '' || districtJsonData.properties.AREA != null) {
          setArea(districtJsonData.properties.AREA);
        } else if (districtJsonData) {
          const geometry = districtJsonData.geometry;
          if (geometry.type === "Polygon") {
            totalArea = getAreaOfPolygon(geometry.coordinates[0]) / 1000000;
          } else if (geometry.type === "MultiPolygon") {
            geometry.coordinates.forEach((polygon) => {
              totalArea += getAreaOfPolygon(polygon[0]) / 1000000;
            });
          }
          setArea(totalArea);
        }

        // Always keep district geometry for report/heatmap maps.
        // Selection map still hides the outline when a locality is chosen.
        setBoundary({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: districtJsonData.properties,
              geometry: districtJsonData.geometry,
            },
          ],
        });
      }
    } catch (error) {
      console.error('Error processing district boundary:', error);
    }
  }, [districtJsonData, selectedCounty]);


  



  const drawer = (
    <>
      <InstructionModal
        open={showInstructionModal}
        setOpen={setShowInstructionModal}
        isMobile={windowWidth < 500}
      />
      <div className="p-2 bg-[#DAB830] flex justify-between font  ">
        <div>
          <img className="w-3/12" src={logo} alt="MYNA" />
        </div>
        <div className="font-[Geo] text-3xl my-auto">MYNA</div>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="p-4">
          <Stack spacing={3}>
          <LanguageSwitcher />

          <div
              className={`text-black text-[1.4rem] !font-extrabold   break-keep gandhi-family`}
            >
             {t("nav.exploreRegion")}
            </div>

          <div
              onClick={() =>
                uploadedgeojson || newPolygon
                  ? toast.error(t("nav.clearPolygonFirst"))
                  : handleGeographyClick("Geography Button")
              }
              className={`text-white text-center break-keep gandhi-family  ${uploadedgeojson || newPolygon
                ? "bg-[#948c8a] cursor-not-allowed"
                : "bg-[#9A7269] hover:bg-[#955c4f] cursor-pointer"
                } transition ease-linear hover: w-2/3 p-2 rounded`}
            >
              {t("nav.chooseGeography")}
            </div>
            {showGeographySign ? (
              <>
                <FormControl fullWidth>
                  <InputLabel id="demo-simple-select-label">{t("nav.state")}</InputLabel>
                  <Select
                    labelId="demo-simple-select-label"
                    id="demo-simple-select"
                    onChange={handleSelectState}
                    label={t("nav.state")}
                    name="state"
                    value={selectedState}
                  >
                    {statesList.length > 0
                      ? sortAlphabetically(statesList).map((item, i) => {
                        return (
                          <MenuItem key={i} value={item}>
                            {displayState(item, activeLang)}
                          </MenuItem>
                        );
                      })
                      : ""}
                  </Select>
                </FormControl>
                <FormControl fullWidth>
                  <InputLabel id="demo-simple-select-label">
                    {t("nav.district")}
                  </InputLabel>
                  <Select
                    labelId="demo-simple-select-label"
                    id="demo-simple-select"
                    onChange={handleSelectCounty}
                    label={t("nav.district")}
                    required
                    name="district"
                    disabled={selectedState ? false : true}
                    value={selectedCounty}
                  >
                    {districtList.length > 0
                      ? sortAlphabetically(districtList, "district").map(
                        (item, i) => {
                          return (
                            <MenuItem key={i} value={item.district}>
                              {displayDistrict(item.district, activeLang)}
                            </MenuItem>
                          );
                        }
                      )
                      : ""}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <InputLabel id="demo-simple-select-label">
                    {t("nav.locality")}
                  </InputLabel>
                  <Select
                    labelId="demo-simple-select-label"
                    id="demo-simple-select"
                    onChange={handleLocalitySelect}
                    label={t("nav.locality")}
                    name="locality"
                    disabled={selectedCounty ? false : true}
                    value={selectedLocality}
                  >
                    {localitiesList?.length > 0
                      ? sortAlphabetically(localitiesList).map((item, i) => {
                        return (
                          <MenuItem key={i} value={item}>
                            {displayLocality(item, activeLang)}
                          </MenuItem>
                        );
                      })
                      : ""}
                  </Select>
                </FormControl>
              </>
            ) : null}
            <div
              onClick={handleDrawerToggle}
              className={`text-white text-center break-keep gandhi-family  ${uploadedgeojson || newPolygon || selectedState
                ? "bg-[#948c8a] cursor-not-allowed"
                : "bg-[#9A7269] hover:bg-[#955c4f] cursor-pointer"
                } transition ease-linear hover: w-2/3 p-2 rounded`}
            >
              {t("nav.drawPolygon")}
            </div>
              <div
                  onClick={() => {
                    if (selectedState) {
                      setBoundary(null);
                      setLocalityPin(null);
                      setSelectedState("");
                      setSelectedCounty("");
                      setSelectedLocality("");
                    }

                    if (newPolygon) {
                      toast.error(t("nav.clearPolygonFirst"));
                    } else {
                      handleShowUploadFileComponent(!showUploadFileComponent);
                    }
                  }}
                  className={`text-white text-center gandhi-family ${newPolygon 
                    ? "bg-[#948c8a] cursor-not-allowed"
                    : "bg-[#9A7269] hover:bg-[#955c4f] cursor-pointer"
                  } transition ease-linear hover: w-2/3 p-2 rounded`}
                  >
                  {t("nav.uploadFile")}
                </div>
            {showUploadFileComponent && (
              <FormControl fullWidth>
                {uploadedgeojson ? (
                  <div
                    onClick={removeFile}
                    className="cursor-pointer border-2 p-3 rounded border-green-400 flex justify-between text-xs ms-1 mt-2 text-red-600"
                  >
                    <div className="my-auto">
                      {uploadedFileName || t("nav.removeFile")}
                    </div>
                    <div classname="my-auto">
                      <CloseOutlined size={12} />
                    </div>
                  </div>
                ) : (
                  <div
                    onMouseEnter={(e) =>
                      selectedState || newPolygon
                        ? ""
                        : setAnchorEl(e.currentTarget)
                    }
                    className=" text-md  text-gray-500 mt-2 border py-2 border-gray-300  rounded-md hover:border-gray-600 hover:text-gray-800 flex gap-2"
                  >
                    <div>
                      <IconButton
                        id="basic-button"
                        disabled={selectedState || newPolygon ? true : false}
                        aria-controls={
                          Boolean(anchorEl) ? "basic-menu" : undefined
                        }
                        aria-haspopup="true"
                        aria-expanded={Boolean(anchorEl) ? "true" : undefined}
                        onClick={(e) =>
                          selectedState || newPolygon
                            ? ""
                            : setAnchorEl(e.currentTarget)
                        }
                      >
                        <AttachFile className="cursor-pointer" />
                        <div className="text-base">
                          {uploadedFileName || t("nav.uploadFileLabel")}
                        </div>
                      </IconButton>
                      <Menu
                        id="basic-menu"
                        anchorEl={anchorEl}
                        open={Boolean(anchorEl)}
                        onClose={handleMouseLeave}
                        onClick={handleMouseLeave}
                        disabled={selectedState || newPolygon ? false : true}
                        MenuListProps={{
                          "aria-labelledby": "basic-button",
                        }}
                        class="top-96"
                      >
                        <MenuItem
                          onClick={() => handleKmlFileInput.current.click()}
                          sx={{ cursor: "pointer" }}
                        >
                          {" "}
                          <img
                            src={kmlFileIcon}
                            alt="img"
                            height="20"
                            width={20}
                          />{" "}
                          <span className="ml-1"> .Kml</span>{" "}
                        </MenuItem>
                        <MenuItem
                          onClick={() => hiddenGeojsonInput.current.click()}
                        >
                          {" "}
                          <VscJson size="25" />{" "}
                          <span className="ml-1"> .geojson</span>{" "}
                        </MenuItem>
                        <MenuItem
                          onClick={() => hiddenShapefileInput.current.click()}
                          sx={{ cursor: "pointer" }}
                        >
                          <AiOutlineFileText size="25" />
                          <span className="ml-1">shapefile.zip </span>
                        </MenuItem>
                      </Menu>
                    </div>
                  </div>
                )}
              </FormControl>
            )}
            <ToastContainer />
            <Typography variant="h6" component="h2">
             <span className="gandhi-family-bold"> {t("nav.date")}</span>
            </Typography>
            <Datepicker
              value={value}
              value2={value2}
              setValue={setValue}
              setValue2={setValue2}
              showdate={showdate}
              setShowdate={setShowdate}
            ></Datepicker>
            
            <FormControl>
              <TextField
                id="standard-basic"
                label={t("nav.nameOfReport")}
                variant="outlined"
                value={reportName ? reportName : ""}
                onChange={(e) => {
                  const inputValue = e.target.value;
                  if (inputValue.length <= REPORT_NAME_MAX_LENGTH) {
                    setReportNameTouched(true);
                    setReportName(inputValue);
                  }
                }}
                error={reportName.length > REPORT_NAME_MAX_LENGTH}
                helperText={
                  reportName.length > REPORT_NAME_MAX_LENGTH
                    ? t("nav.reportNameTooLong", { max: REPORT_NAME_MAX_LENGTH })
                    : null
                }
              />
            </FormControl>
            {/* <div
              onClick={() =>
                uploadedgeojson || newPolygon
                  ? toast.error(
                    "Please clear polygon before using this feature"
                  )
                  : handleGeographyClick("Geography Button")
              }
              className={`text-white text-center break-keep gandhi-family  ${uploadedgeojson || newPolygon
                ? "bg-[#948c8a] cursor-not-allowed"
                : "bg-[#9A7269] hover:bg-[#955c4f] cursor-pointer"
                } transition ease-linear hover: w-2/3 p-2 rounded`}
            >
              CHOOSE GEOGRAPHY
            </div> */}
            {/* {showGeographySign ? (
              <>
                <FormControl fullWidth>
                  <InputLabel id="demo-simple-select-label">State</InputLabel>
                  <Select
                    labelId="demo-simple-select-label"
                    id="demo-simple-select"
                    onChange={handleSelectState}
                    label="State"
                    name="state"
                    value={selectedState}
                  >
                    {statesList.length > 0
                      ? sortAlphabetically(statesList).map((item, i) => {
                        return (
                          <MenuItem key={i} value={item}>
                            {item}
                          </MenuItem>
                        );
                      })
                      : ""}
                  </Select>
                </FormControl>
                <FormControl fullWidth>
                  <InputLabel id="demo-simple-select-label">
                    District
                  </InputLabel>
                  <Select
                    labelId="demo-simple-select-label"
                    id="demo-simple-select"
                    onChange={handleSelectCounty}
                    label="district"
                    required
                    name="district"
                    disabled={selectedState ? false : true}
                    value={selectedCounty}
                  >
                    {districtList.length > 0
                      ? sortAlphabetically(districtList, "district").map(
                        (item, i) => {
                          return (
                            <MenuItem key={i} value={item.district}>
                              {item.district}
                            </MenuItem>
                          );
                        }
                      )
                      : ""}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <InputLabel id="demo-simple-select-label">
                    Locality
                  </InputLabel>
                  <Select
                    labelId="demo-simple-select-label"
                    id="demo-simple-select"
                    onChange={handleLocalitySelect}
                    label="Locality"
                    name="locality"
                    disabled={selectedCounty ? false : true}
                    value={selectedLocality}
                  >
                    {localitiesList?.length > 0
                      ? sortAlphabetically(localitiesList).map((item, i) => {
                        return (
                          <MenuItem key={i} value={item}>
                            {item}
                          </MenuItem>
                        );
                      })
                      : ""}
                  </Select>
                </FormControl>
              </>
            ) : null} */}

            <input
              type="file"
              accept=".zip"
              ref={hiddenShapefileInput}
              disabled={selectedState || newPolygon ? true : false}
              onChange={handleZipFile}
              style={{ display: "none" }}
            />
            <input
              type="file"
              accept=".kml"
              ref={handleKmlFileInput}
              disabled={selectedState || newPolygon ? true : false}
              onChange={handleKmlFile}
              style={{ display: "none" }}
            />
            <input
              type="file"
              accept=".geojson"
              ref={hiddenGeojsonInput}
              disabled={selectedState || newPolygon ? true : false}
              onChange={handleGeoFile}
              style={{ display: "none" }}
            />
            <Tooltip title={t("nav.generateReportTooltip")}>
              <Button
                type="submit"
                style={{ backgroundColor: "#DAB830", color: "white" }}
                variant="contained"
              >
                <span className="gandhi-family-bold">{t("nav.generateReport")}</span>
              </Button>
            </Tooltip>
           
          </Stack>
        </div>
        <div className="mt-4 p-4 text-sm text-gray-500 gandhi-family">
          <Stack spacing={1}>
            {/* <Link to="/heatmap">HeatMap</Link> */}
            <a href="https://www.youtube.com/watch?v=bqPDnbQ9v8Y" target="_blank" rel="noreferrer" onclick="gtag('event', 'click', {'event_category': 'YouTube', 'event_label': 'MYNA User'});">{t("nav.watchVideo")}</a>
            <Link to="/about">{t("nav.aboutMyna")}</Link>
            <Link to="/instructions">{t("nav.howToUse")}</Link>
          </Stack>
        </div>
      </form>
    </>
  );
  const container =
    window !== undefined ? () => window().document.body : undefined;
  return (
    <>
      {/* <ThemeProvider theme={themeOne}> */}
      {showreport ? (
        <Report
          bufferArea={bufferArea}
          setBufferArea={setBufferArea}
          bufferData={bufferData}
          orgPolyCoords={orgPolyCoords}
          boundary={boundary}
          setBoundary={setBoundary}
          selectedState={selectedState}
          reportName={reportName}
          setSelectedState={setSelectedState}
          selectedCounty={selectedCounty}
          setSelectedCounty={setSelectedCounty}
          selectedLocality={selectedLocality}
          setSelectedLocality={setSelectedLocality}
          localityPin={localityPin}
          data={Finaldata}
          setShowGeographySign={setShowGeographySign}
          dataForMap={uploadedgeojson}
          setFinaldata={setFinaldata}
          setShowreport={setShowreport}
          setReportName={setReportName}
          setUploadedgeojson={setUploadedgeojson}
          setNewPolygon={handleSetNewPolygon}
          setUploadedFileName={setUploadedFileName}
          newPolygon={newPolygon}
          editedData={editedData}
          setEditedData={setEditedData}
          setIsZoomRequired={setIsZoomRequired}
          startDate={value}
          endDate={value2}
          area={area}
          mediumForReport={mediumForReport}
        ></Report>
      ) : (
        <Box sx={{ display: "flex" }}>
          <CssBaseline />
          <AppBar
            position="fixed"
            sx={{
              display: { sm: "none" },
              width: { sm: `calc(100% - ${drawerWidth}px)` },
              ml: { sm: `${drawerWidth}px` },
              backgroundColor: "#DAB830",
            }}
          >
            <Toolbar>
              <IconButton
                color="inherit"
                aria-label="open drawer"
                edge="start"
                onClick={handleDrawerToggle}
                sx={{ mr: 2, display: { sm: "none" } }}
              >
                <MenuIcon />
              </IconButton>
              <Typography variant="h6" noWrap component="div">
                <span className="font-[geo]"> myna</span>
              </Typography>
            </Toolbar>
          </AppBar>

          <Box
            component="nav"
            sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}
            aria-label="mailbox folders"
          >
            {/* The implementation can be swapped with js to avoid SEO duplication of links. */}
            <Drawer
              container={container}
              variant="temporary"
              open={mobileOpen}
              onClose={handleDrawerToggle}
              ModalProps={{
                keepMounted: true, // Better open performance on mobile.
              }}
              sx={{
                display: { xs: "block", sm: "none" },
                "& .MuiDrawer-paper": {
                  boxSizing: "border-box",
                  width: drawerWidth - 50,
                },
              }}
            >
              {drawer}
            </Drawer>
            <Drawer
              variant="permanent"
              // ModalProps={{
              //   keepMounted: false,
              // }}
              sx={{
                display: { xs: "none", sm: "block" },
                "& .MuiDrawer-paper": {
                  boxSizing: "border-box",
                  width: drawerWidth,
                },
              }}
              open
            >
              {drawer}
            </Drawer>
          </Box>
          <Box
            component="main"
            sx={{
              flexGrow: 1,
              p: 0,
              width: { sm: `calc(100% - ${drawerWidth}px)` },
            }}
          >
            <Reportmap
              // mapRef={mapRef}
              bufferArea={bufferArea}
              setBufferArea={setBufferArea}
              bufferData={bufferData}
              setBufferData={setBufferData}
              orgPolyCoords={orgPolyCoords}
              setOrgPolyCoords={setOrgPolyCoords}
              isStateData={isStateData}
              key={uploadedgeojson}
              boundary={boundary}
              setBoundary={setBoundary}
              selectedState={selectedState}
              selectedCounty={selectedCounty}
              selectedLocality={selectedLocality}
              localityPin={localityPin}
              newPolygon={newPolygon}
              setNewPolygon={handleSetNewPolygon}
              setGeoJson={setGeoJson}
              setShowGeographySign={setShowGeographySign}
              setData={setUploadedgeojson}
              data={uploadedgeojson}
              toast={toast}
              reportName={reportName}
              isZoomRequired={isZoomRequired}
              setIsZoomRequired={setIsZoomRequired}
              removeFile={removeFile}
              editedData={editedData}
              setEditedData={setEditedData}
              setArea={setArea}
              setMediumForReport={setMediumForReport}
              uploadedgeojson={uploadedgeojson}
            />
          </Box>
        </Box>
      )}
      {/* </ThemeProvider> */}
    </>
  );
}

Main.propTypes = {
  window: PropTypes.func,
};

const mapStateToProps = (state) => {
  return {
    getListOfStates: state?.UserReducer?.getListOfStates,
    getListOfDistrict: state?.UserReducer?.getListOfDistrict,
  };
};

export default connect(mapStateToProps, {
  GET_COUNT_BY_SCIENTIFIC_NAME,
  GET_DATA_FOR_IUCN_REDLIST_TABLE,
  GET_WATERBIRD_CONGREGATION_DATA,
  GET_DATA_FOR_ENDEMIC_SPECIES_TABLE,
  GET_MOST_COMMON_SPECIES_DATA,
  GET_SEASONAL_CHAT_DATA,
  GET_HOTSPOT_AREAS,
  GET_COMPLETE_LIST_OF_SPECIES,
  GET_COMPLETE_LIST_OF_SPECIES_GI,
  GET_ALL_EFFORT_DETAILS,
  GET_SOIB_CONCERN_STATUS,
  GET_ALL_YEARS_COUNT
})(Main);
