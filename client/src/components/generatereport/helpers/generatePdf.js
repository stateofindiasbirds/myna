import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import html2canvas from "html2canvas";
import Logo from "../../../assets/images/logo.png";
import Myna from "../../../assets/images/myna.png";
import dayjs from "dayjs";
import "../../../assets/fonts/GandhiFont-bold.js";
import "../../../assets/fonts/GandhiSans-Regular-normal orig.js";
import { PDFDocument } from 'pdf-lib';

import {
  removeSpace,
  generateCompleteListOfSpeciesData,
  generateEndemicData,
  generateIUCNData,
  generateSOIBData,
  generateWaterBirdCongregationData,
  addPageIfLessSpaceLeft,
  generateHotspotData,
  isHeadingRequired,
  generateCustomFirstCellWithScientificName,
  generateObservationList,
  localizeCategory,
  createHyperlinkForYear,
  createHyperlinkForYearSoib
  // genrateSoibConcernStatus
} from "./generateReportTableData";
// import { data } from "autoprefixer";
import { generateFirstPage } from "./generateFirstPage";
import {
  getReportLabels,
  displayState,
  displayDistrict,
} from "../../../i18n/reportLabels";
import { normalizeLanguage } from "../../../i18n";
import { createPdfLocalizer, preloadScriptFonts, needsImageText } from "./pdfLocalization";
export const handleDownloadPdf = async (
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
  indiaEndemicCount,
  scheduleICount,
  soibHighPriorityCount,
  iucnRedListCount,
  migrateCount,
  totalCount,
  cmsAppendixSpecies,
  citesAppendixSpecies,
  soibConservationConcernSpecies,
  NT_Count,
  VU_Count,
  EN_Count,
  CR_Count,
  effortDetails,
  getSoibConcernStatus,
  startDate,
  endDate,
  getSeasonalChartData,
  labels,
  language = "en",
  localizedReportName = ""
) => {
  const shouldDrawTable = (data) => {
    return data.length > 0 ? true : false;
  };
  // English: vector text with the Gandhi fonts (unchanged).
  // Other languages: Latin text/numbers/hyperlinks stay vector; Indic text is rendered by
  // the browser (Noto fonts, proper shaping) and embedded as images (see pdfLocalization.js).
  const pdfLang = normalizeLanguage(language);
  const L = getReportLabels(pdfLang);
  void labels;
  let tableStartPage = 0;
  let tableEndPage = 0;
  let backgroundColorForHeading = [];
  let headerRequiredOnPageNumber = [];
  const rowColors = ["#F3EDE8", "#C8D8DC"];
  setPdfDownloadStatus(L.pdf?.creatingLayout || "Creating Layout..");
  const pdf = new jsPDF({ format: "a4" });
  const localizer = createPdfLocalizer(pdf, pdfLang);
  if (localizer.enabled) {
    const flatten = (o) =>
      Object.values(o || {}).flatMap((v) => (typeof v === "object" ? flatten(v) : [String(v)]));
    await preloadScriptFonts([
      ...flatten(L),
      displayState(selectedState, pdfLang),
      displayDistrict(selectedCounty, pdfLang),
      localizedReportName,
    ]);
    localizer.installAutoTable();
  }
  const localizeSpeciesCategories = (list) =>
    Array.isArray(list)
      ? list.map((item) =>
          item && typeof item.species === "string"
            ? { ...item, species: localizeCategory(item.species, pdfLang) }
            : item
        )
      : list;
  const localizedState = displayState(selectedState, pdfLang);
  const localizedCounty = displayDistrict(selectedCounty, pdfLang);
  // capturing multiple images
  // Google Maps draws tiles/overlays with CSS transforms that html2canvas
  // often skips — convert transform matrix to left/top so polygons appear.
  const prepareGoogleMapForCapture = (root) => {
    if (!root) return () => {};
    const transformed = root.querySelectorAll(".gm-style div");
    const restorers = [];
    transformed.forEach((node) => {
      const style = window.getComputedStyle(node);
      const transform = style.transform;
      if (!transform || transform === "none") return;
      const match = transform.match(/matrix\(([^)]+)\)/);
      if (!match) return;
      const parts = match[1].split(",").map((v) => parseFloat(v.trim()));
      if (parts.length < 6 || (parts[4] === 0 && parts[5] === 0)) return;
      const prevTransform = node.style.transform;
      const prevLeft = node.style.left;
      const prevTop = node.style.top;
      node.style.transform = "none";
      node.style.left = `${parts[4]}px`;
      node.style.top = `${parts[5]}px`;
      restorers.push(() => {
        node.style.transform = prevTransform;
        node.style.left = prevLeft;
        node.style.top = prevTop;
      });
    });
    return () => restorers.forEach((restore) => restore());
  };

  const captureCanvasOld = async (ref) => {
    if (!ref?.current) {
      console.warn("Skipping capture: Element not found.");
      return null;
    }
    const restore = prepareGoogleMapForCapture(ref.current);
    try {
      return await html2canvas(ref.current, {
        windowWidth: 1600,
        useCORS: true,
        allowTaint: true,
        logging: false,
        ignoreElements: (node) => node?.tagName === "IFRAME",
      });
    } catch (err) {
      console.warn("Map/heatmap capture failed:", err);
      return null;
    } finally {
      restore();
    }
  };
  const captureCanvas = async (elementRef) => {
    if (!elementRef?.current) return null;
    const restore = prepareGoogleMapForCapture(elementRef.current);
    try {
      return await html2canvas(elementRef.current, {
        useCORS: true,
        allowTaint: true,
        logging: false,
        windowWidth: elementRef.current.scrollWidth,
        windowHeight: elementRef.current.scrollHeight,
        scale: 2,
        ignoreElements: (node) => node?.tagName === "IFRAME",
      });
    } catch (err) {
      console.warn("Canvas capture failed:", err);
      return null;
    } finally {
      restore();
    }
  };
  const canvasToDataUrl = (canvas) =>
    canvas && typeof canvas.toDataURL === "function"
      ? canvas.toDataURL("image/png")
      : null;

  setPdfDownloadStatus("Gathering Data...");
  const canvas2 = await captureCanvas(otherScreen);
  const canvas5 = await captureCanvas(chartRef);
  const canvas7 = await captureCanvasOld(heatmapRef);

// console.log("heatmapRef",heatmapRef)


const lockPdf = async (jsPDFDoc, pdfName) => {
  // Convert jsPDF output to bytes
  const jsPdfBytes = jsPDFDoc.output('arraybuffer');

  // Load into pdf-lib
  const pdfDoc = await PDFDocument.load(jsPdfBytes);

  // (Optional) Flatten all form fields – if using interactive content
  const form = pdfDoc.getForm();
  form.flatten(); // Makes text permanent (not editable)

  // Save the PDF
  const lockedPdfBytes = await pdfDoc.save();

  // Trigger download
  const blob = new Blob([lockedPdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = pdfName;
  a.click();
  URL.revokeObjectURL(url);

  setPdfDownloadStatus("Completed");
  setTimeout(() => {
    setPdfDownloadStatus("Download Pdf");
    setChangeLayoutForReport(false);
  }, 2000);
};


  // setPdfDownloadStatus("Gathering Data...");
  // const canvas2 = await html2canvas(otherScreen?.current, {
  //   windowWidth: 1600,
  //   useCORS: true,
  //   // proxy: "server.js",
  // });
  
  // setPdfDownloadStatus("Gathering Data...");
  // const canvas5 = await html2canvas(chartRef?.current, {
  //   windowWidth: 1600,
  //   useCORS: true,
  //   // proxy: "server.js",
  // });

  // setPdfDownloadStatus("Gathering Data...");
  // const canvas7 = await html2canvas(heatmapRef?.current, {
  //   windowWidth: 1600,
  //   useCORS: true,
  //   // proxy: "server.js",
  // });
 


  setPdfDownloadStatus("Creating Tables...");
  let canvas3 = null;
  let canvas4 = null;
  let canvas6 = null;
  try {
    if (mostCommonSpeciesDiv?.current) {
      canvas3 = await html2canvas(mostCommonSpeciesDiv.current, {
        windowWidth: 2000,
        useCORS: true,
      });
    }
  } catch (err) {
    console.warn("mostCommonSpecies capture failed:", err);
  }
  setPdfDownloadStatus("Writing Images...");
  try {
    if (seasonalChartDiv?.current) {
      canvas4 = await html2canvas(seasonalChartDiv.current, {
        windowWidth: 2000,
        useCORS: true,
      });
    }
  } catch (err) {
    console.warn("seasonalChart capture failed:", err);
  }
  setPdfDownloadStatus("Almost Done...");
  setPdfDownloadStatus("Please wait...");
  try {
    if (footer?.current) {
      canvas6 = await html2canvas(footer.current, {
        windowWidth: 1300,
        useCORS: true,
      });
    }
  } catch (err) {
    console.warn("footer capture failed:", err);
  }
  // Generating data for various tables
  const iucnData = generateIUCNData(getDataForIucnRedListTable, pdfLang);

  const soibData = generateSOIBData(getSoibConcernStatus, pdfLang);
  // const soibConcernData = genrateSoibConcernStatus(getSoibConcernStatus);
  const endemicData = generateEndemicData(getDataForEndemicSpeciesTable, pdfLang);
  const waterBirdCongregationsData = generateWaterBirdCongregationData(
    getDataForWaterbirdCongregation,
    pdfLang
  );
  const completeListOfSpeciesData = generateCompleteListOfSpeciesData(
    completeListOfSpecies,
    pdfLang
  );

  const hotspotList = generateHotspotData(getHotspotAreas, pdfLang);
  const observationsList = generateObservationList(effortDetails, L);
  //writing first page with basic details to pdf in image format
  const pdfWidth = pdf.internal.pageSize.getWidth();
  generateFirstPage(
    pdf,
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
    indiaEndemicCount,
    scheduleICount,
    soibHighPriorityCount,
    iucnRedListCount,
    migrateCount,
    totalCount,
    localizeSpeciesCategories(cmsAppendixSpecies),
    localizeSpeciesCategories(citesAppendixSpecies),
    localizeSpeciesCategories(soibConservationConcernSpecies),
    NT_Count,
    VU_Count,
    EN_Count,
    CR_Count,
    L,
    localizer.text
  );
  //working on next page which has IUCN RED... table
  const footerImg = canvasToDataUrl(canvas6);
  const footerImgProperty = footerImg
    ? pdf.getImageProperties(footerImg)
    : null;

  const footerImgHeight = footerImgProperty
    ? (footerImgProperty.height * pdfWidth) / footerImgProperty.width
    : 0;
  (soibData.length > 0 ||
    endemicData.length > 0 ||
    waterBirdCongregationsData > 0 || iucnData.length > 0) &&
    pdf.addPage();
  if (shouldDrawTable(soibData)) {
    pdf.autoTable({
      headStyles: {
      fillColor: [154, 114, 105],
      cellPadding: 5,
      halign: "center",
      font: "GandhiFont",
      fontStyle: "bold",
      },
      head: [[L.tables.soibHighPriority]],
      margin: { top: 30 },
      body: [],
      startY: 40,
      font: "GandhiSans-Regular",
      fontStyle: "normal",
      rowPageBreak: "avoid",
    });
    // defining header image data
    //second table
    //tableStartPage and tableEndPage is repeated at start and end of table to know pagenumber on which repeater table title is required
    tableStartPage = pdf.internal.getNumberOfPages();
    pdf.autoTable({
      margin: { top: 0 },
      body: soibData,
      headStyles: {
        fillColor: [232, 232, 232],
        textColor: [54, 54, 54],
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.tables.species,  L.tables.frequencyOfReporting, L.tables.yearOfLatestReport]],
      styles: {
        cellPadding: 4, // Set padding for all cells
        font: "GandhiSans-Regular",
        fontStyle: "normal",
      },
      rowPageBreak: "avoid",
      startY: removeSpace(pdf.previousAutoTable.finalY),
      didParseCell: function (data) {
        data.cell.styles.fontStyle = "bold";
        const { row } = data;
        const fillColor = rowColors[row.index % 2];
        if (fillColor && row.section !== "head") {
          data.cell.styles.fillColor = fillColor;
        }
        const doesExist = backgroundColorForHeading.find(
          (item) => item.pageNo === data.doc.internal.getNumberOfPages()
        );
        if (doesExist) {
          const foundIndex = backgroundColorForHeading.indexOf(doesExist);
          backgroundColorForHeading.splice(foundIndex, 1, {
            color: fillColor,
            pageNo: data.doc.internal.getNumberOfPages(),
          });
          return;
        }
        backgroundColorForHeading.push({
          color: fillColor,
          pageNo: data.doc.internal.getNumberOfPages(),
        });
      },
      didDrawCell: (data) => {
        generateCustomFirstCellWithScientificName(data, pdf, rowColors);
        createHyperlinkForYearSoib(pdf,data,rowColors)
      },
      didDrawPage: function (data) {
        data.settings.margin.top = 54;
      },
    });
    tableEndPage = pdf.internal.getNumberOfPages();
    isHeadingRequired(
      tableStartPage,
      tableEndPage,
      backgroundColorForHeading,
      [L.tables.soibHighPriority],
      [L.tables.species, L.tables.frequencyOfReporting, L.tables.yearOfLatestReport],
      headerRequiredOnPageNumber
    );
    addPageIfLessSpaceLeft(pdf.previousAutoTable.finalY) && pdf.addPage();
  }

  if (shouldDrawTable(iucnData)) {
    pdf.autoTable({
      headStyles: {
        fillColor: [154, 114, 105],
        cellPadding: 5,
        halign: "center",
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.tables.iucnRedlistSpecies]],
      body: [],
      startY: addPageIfLessSpaceLeft(
        pdf.previousAutoTable.finalY,
        "createMargin"
      ),
      font: "GandhiSans-Regular",
      fontStyle: "normal",
      rowPageBreak: "avoid",
    });
   
    tableStartPage = pdf.internal.getNumberOfPages();
    pdf.autoTable({
      body: iucnData,
      headStyles: {
        fillColor: [232, 232, 232],
        textColor: [54, 54, 54],
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.tables.species, L.tables.iucnStatus, L.tables.frequencyOfReporting, L.tables.yearOfLatestReport]],
      styles: {
        cellPadding: 4, // Set padding for all cells
        font: "GandhiSans-Regular",
        fontStyle: "normal",
      },
      rowPageBreak: "avoid",
      startY: removeSpace(pdf.previousAutoTable.finalY),
      didParseCell: function (data) {
        data.cell.styles.fontStyle = "bold";
        const { row } = data;
        const fillColor = rowColors[row.index % 2];
        if (fillColor && row.section !== "head") {
          data.cell.styles.fillColor = fillColor;
        }
        const doesExist = backgroundColorForHeading.find(
          (item) => item.pageNo === data.doc.internal.getNumberOfPages()
        );
        if (doesExist) {
          const foundIndex = backgroundColorForHeading.indexOf(doesExist);
          backgroundColorForHeading.splice(foundIndex, 1, {
            color: fillColor,
            pageNo: data.doc.internal.getNumberOfPages(),
          });
          return;
        }
        backgroundColorForHeading.push({
          color: fillColor,
          pageNo: data.doc.internal.getNumberOfPages(),
        });
      },
      // didDrawCell: (data) => {
      //   generateCustomFirstCellWithScientificName(data, pdf, rowColors);
      // },
      didDrawCell: (data) => {
        generateCustomFirstCellWithScientificName(data, pdf, rowColors);
        createHyperlinkForYear(pdf,data,rowColors)
      },
     
      didDrawPage: function (data) {
        data.settings.margin.top = 54;
      },
    });
    tableEndPage = pdf.internal.getNumberOfPages();
    isHeadingRequired(
      tableStartPage,
      tableEndPage,
      backgroundColorForHeading,
      [L.tables.iucnRedlistSpecies],
      [L.tables.species, L.tables.iucnStatus, L.tables.frequencyOfReporting, L.tables.yearOfLatestReport],
      headerRequiredOnPageNumber
    );
    addPageIfLessSpaceLeft(pdf.previousAutoTable.finalY) && pdf.addPage();
  }
  if (shouldDrawTable(endemicData)) {
    pdf.autoTable({
      headStyles: {
        fillColor: [154, 114, 105],
        cellpadding: 4,
        halign: "center",
        cellPadding: 5,
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.tables.endemicSpecies]],
      body: [],
      font: "GandhiSans-Regular",
      fontStyle: "normal",
      rowPageBreak: "avoid",
      startY: addPageIfLessSpaceLeft(
        pdf.previousAutoTable.finalY,
        "createMargin"
      ),
    });
    tableStartPage = pdf.internal.getNumberOfPages();
    pdf.autoTable({
      body: endemicData,
      headStyles: {
        fillColor: [232, 232, 232],
        textColor: [54, 54, 54],
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.tables.species, L.tables.endemicRegion, L.tables.frequencyOfReporting, L.tables.yearOfLatestReport]],
      styles: {
        cellPadding: 4, // Set padding for all cells
        font: "GandhiSans-Regular",
        fontStyle: "normal",
      },
      rowPageBreak: "avoid",
      startY: removeSpace(pdf.previousAutoTable.finalY),
      didParseCell: function (data) {
        const { row } = data;
        const fillColor = rowColors[row.index % 2];
        if (fillColor && row.section !== "head") {
          data.cell.styles.fillColor = fillColor;
        }
        const doesExist = backgroundColorForHeading.find(
          (item) => item.pageNo === data.doc.internal.getNumberOfPages()
        );
        if (doesExist) {
          const foundIndex = backgroundColorForHeading.indexOf(doesExist);
          backgroundColorForHeading.splice(foundIndex, 1, {
            color: fillColor,
            pageNo: data.doc.internal.getNumberOfPages(),
          });
          return;
        }
        backgroundColorForHeading.push({
          color: fillColor,
          pageNo: data.doc.internal.getNumberOfPages(),
        });
      },
      alternateRowStyles: {
        fillColor: [200, 216, 220], // Light gray
      },
      didDrawPage: function (data) {
        data.settings.margin.top = 54;
      },
      didDrawCell: (data) => {
        generateCustomFirstCellWithScientificName(data, pdf, rowColors);
        createHyperlinkForYear(pdf,data,rowColors)
      },
    });
    tableEndPage = pdf.internal.getNumberOfPages();
    isHeadingRequired(
      tableStartPage,
      tableEndPage,
      backgroundColorForHeading,
      [L.tables.endemicSpecies],
      [L.tables.species, L.tables.endemicRegion, L.tables.frequencyOfReporting, L.tables.yearOfLatestReport],
      headerRequiredOnPageNumber
    );
    addPageIfLessSpaceLeft(pdf.previousAutoTable.finalY) && pdf.addPage();
  }
  if (shouldDrawTable(waterBirdCongregationsData)) {
    pdf.autoTable({
      headStyles: {
        fillColor: [154, 114, 105],
        cellpadding: 4,
        halign: "center",
        cellPadding: 5,
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.tables.waterbirdCongregations]],
      body: [],
      font: "GandhiSans-Regular",
      fontStyle: "normal",
      rowPageBreak: "avoid",
      startY: addPageIfLessSpaceLeft(
        pdf.previousAutoTable.finalY,
        "createMargin"
      ),
    });
    tableStartPage = pdf.internal.getNumberOfPages();
    pdf.autoTable({
      headStyles: {
        fillColor: [232, 232, 232],
        textColor: [54, 54, 54],
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.tables.species, L.tables.highestCount, L.tables.onePercentBiogeographic, L.tables.yearOfReport]],
      body: waterBirdCongregationsData,
      rowPageBreak: "avoid",
      startY: removeSpace(pdf.previousAutoTable.finalY),
      styles: {
        cellPadding: 4, // Set padding for all cells
        font: "GandhiSans-Regular",
        fontStyle: "normal",
      },
      didParseCell: function (data) {
        const { row } = data;
        const fillColor = rowColors[row.index % 2];
        if (fillColor && row.section !== "head") {
          data.cell.styles.fillColor = fillColor;
        }
        const doesExist = backgroundColorForHeading.find(
          (item) => item.pageNo === data.doc.internal.getNumberOfPages()
        );
        if (doesExist) {
          const foundIndex = backgroundColorForHeading.indexOf(doesExist);
          backgroundColorForHeading.splice(foundIndex, 1, {
            color: fillColor,
            pageNo: data.doc.internal.getNumberOfPages(),
          });
          return;
        }
        backgroundColorForHeading.push({
          color: fillColor,
          pageNo: data.doc.internal.getNumberOfPages(),
        });
      },

      didDrawPage: function (data) {
        data.settings.margin.top = 54;
      },
      didDrawCell: (data) => {
        generateCustomFirstCellWithScientificName(data, pdf, rowColors);
        createHyperlinkForYear(pdf,data,rowColors)
      },
    });
    tableEndPage = pdf.internal.getNumberOfPages();
    isHeadingRequired(
      tableStartPage,
      tableEndPage,
      backgroundColorForHeading,
      [L.tables.waterbirdCongregations],
      [L.tables.species, L.tables.highestCount, L.tables.onePercentBiogeographic],
      headerRequiredOnPageNumber
    );
  }
  (!shouldDrawTable(waterBirdCongregationsData) && !addPageIfLessSpaceLeft(pdf.previousAutoTable.finalY)) && pdf.addPage();
  shouldDrawTable(waterBirdCongregationsData) && pdf.addPage();

  const mostCommonSpeciesImg = canvasToDataUrl(canvas3);
  if (mostCommonSpeciesImg) {
    const mostCommonSpeciesImgProperty =
      pdf.getImageProperties(mostCommonSpeciesImg);
    const mostCommonSpeciesHeight =
      (mostCommonSpeciesImgProperty.height * pdfWidth) /
      mostCommonSpeciesImgProperty.width;
    pdf.addImage(
      mostCommonSpeciesImg,
      "PNG",
      0,
      40,
      pdfWidth,
      mostCommonSpeciesHeight,
      "one",
      "fast"
    );
  }

  // pdf.addPage()

  const sesonalChartImg = canvasToDataUrl(canvas4);
  if (sesonalChartImg) {
    const seasonalChartImgProperties = pdf.getImageProperties(sesonalChartImg);
    const seasonalChartHeight =
      (seasonalChartImgProperties.height * pdfWidth) /
      seasonalChartImgProperties.width;
    pdf.addPage();
    pdf.addImage(
      sesonalChartImg,
      "PNG",
      0,
      40,
      pdfWidth,
      seasonalChartHeight,
      "two",
      "fast"
    );
  }
  const secondImg = canvasToDataUrl(canvas2);
  if (secondImg) {
    if (getSeasonalChartData?.length) pdf.addPage();
    const hotspotImageProperties = pdf.getImageProperties(secondImg);
    // Edge-to-edge map capture on the left; compact hotspot stats stay beside it
    let mapImgWidth = 154;
    const mapImgX = 5;
    const mapImgY = 48;
    const pageHeight = pdf.internal.pageSize.getHeight();
    let hotspotImageHeight =
      (hotspotImageProperties.height * mapImgWidth) / hotspotImageProperties.width;
    const maxMapHeight = pageHeight - mapImgY - 18;
    if (hotspotImageHeight > maxMapHeight) {
      const scale = maxMapHeight / hotspotImageHeight;
      hotspotImageHeight = maxMapHeight;
      mapImgWidth = mapImgWidth * scale;
    }
     secondImg && pdf.addImage(
      secondImg,
      "PNG",
      mapImgX,
      mapImgY,
      mapImgWidth,
      hotspotImageHeight,
      "three",
      "fast"
    );
    let isShiftingRequiredafterHotspot = false;
    if (hotspotList?.length > 3) {
      isShiftingRequiredafterHotspot = true;
    }
    pdf.setFillColor("#000000");
  
     pdf.autoTable({
      body: hotspotList,
      headStyles: {
        fillColor: [154, 114, 105],
        cellPadding: 2,
        textColor: [255, 255, 255],
        font: "GandhiFont",
        fontStyle: "bold",
        fontSize: 8,
      },
      head: [[L.tables.topHotspots, L.tables.noOfSpecies]],
      styles: {
        cellPadding: 2,
        font: "GandhiSans-Regular",
        fontStyle: "normal",
        fontSize: 7,
      },
      columnStyles: {
        0: { cellWidth: 32 },
        1: { cellWidth: 16, halign: "center" },
      },
      tableWidth: 46,
      rowPageBreak: "avoid",
      startY: 48,
      margin: { left: 161, right: 4 },
      didParseCell: function (data) {
        const { row } = data;
        if (row.section !== "head") {
          const fillColor = rowColors[row.index % 2];
          if (fillColor && row.section !== "head") {
            data.cell.styles.fillColor = fillColor;
          }
        }
      },
    });

    pdf.addPage();
  }

      if (canvas5) {
        const secondImg2 = canvasToDataUrl(canvas5);
          if (secondImg2 && secondImg2.startsWith("data:image/png")) {
            const hotspotImageProp = pdf.getImageProperties(secondImg2);
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();

            const imgAspectRatio = hotspotImageProp.width / hotspotImageProp.height;
            let imgWidth = pageWidth + 60 ;
            let imgHeight = imgWidth / imgAspectRatio;

            if (imgHeight > pageHeight - 80) {
              imgHeight = pageHeight - 80;
              imgWidth = imgHeight * imgAspectRatio;
            }

            const xPos = (pageWidth - imgWidth) / 2;
            const yPos = 60;

            pdf.addImage(
              secondImg2,
              "PNG",
              xPos,
              yPos,
              imgWidth,
              imgHeight,
              "five",
              "fast"
            );
        }
      }
      pdf.addPage();

    const seventhImg = canvasToDataUrl(canvas7);
    const fifthImage = canvasToDataUrl(canvas5);
    // console.log("fifthImage",fifthImage);
    // console.log("heatmapRef.current.style.width",heatmapRef.current.style.width)
    if(seventhImg && seventhImg.startsWith("data:image/png")){ 
      // console.log("seventhImg",seventhImg)
      const heatmapImageProperties = pdf.getImageProperties(seventhImg);
      const pageWidthHmap = pdf.internal.pageSize.getWidth();
      const imgWidthHmap = 280; // Fixed width (you can modify this)
      const xPosHmap = (pageWidthHmap - imgWidthHmap) / 2; // Center horizontally
      const mapYPosition = 60; // Starting position of the heatmap image
      // const nextStartPosition = 40 + hotspotImageHeight + 20; 

      const heatmapImageHeight =
        (heatmapImageProperties.height * imgWidthHmap) / heatmapImageProperties.width;
        const heatmapEndY = mapYPosition + heatmapImageHeight;
        const marginBelowSeventhImg = 10; // Adjust this value as needed
        const yPos = heatmapEndY + marginBelowSeventhImg;
        
        pdf.addImage(
          seventhImg,
          "PNG",
          xPosHmap,
          mapYPosition,
          imgWidthHmap,
          heatmapImageHeight,
          "seven",
          "fast"
        );
      }


  pdf.addPage();
  if (shouldDrawTable(completeListOfSpeciesData)) {
    pdf.autoTable({
      headStyles: {
        fillColor: [154, 114, 105],
        cellpadding: 4,
        halign: "center",
        cellPadding: 5,
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.completeListOfSpecies]],
      body: [],
      font: "GandhiSans-Regular",
      margin: { top: 0},
      fontStyle: "normal",
      rowPageBreak: "avoid",
      startY:40,
    });
      tableStartPage = pdf.internal.getNumberOfPages();
      pdf.autoTable({
        body: completeListOfSpeciesData,
        headStyles: {
          fillColor: [232, 232, 232],
          textColor: [54, 54, 54],
          font: "GandhiFont",
          fontStyle: "bold",
        },
        head: [[L.tables.species, L.tables.soibPriority, L.tables.iucn, L.tables.endemicRegion, L.tables.wlpa]],
        styles: {
          cellPadding: 3, // Set padding for all cells
          font: "GandhiSans-Regular",
          fontStyle: "normal",
        },
        rowPageBreak: "avoid",
        startY: removeSpace(pdf.previousAutoTable.finalY),
        alternateRowStyles: {
          fillColor: [200, 216, 220], // Light gray
        },
        didParseCell: function (data) {
          const { row } = data;
          const fillColor = rowColors[row.index % 2];
          if (fillColor && row.section !== "head") {
            data.cell.styles.fillColor = fillColor;
          }
        const doesExist = backgroundColorForHeading.find(
          (item) => item.pageNo === data.doc.internal.getNumberOfPages()
        );
        if (doesExist) {
          const foundIndex = backgroundColorForHeading.indexOf(doesExist);
          backgroundColorForHeading.splice(foundIndex, 1, {
            color: fillColor,
            pageNo: data.doc.internal.getNumberOfPages(),
          });
          return;
        }
        backgroundColorForHeading.push({
          color: fillColor,
          pageNo: data.doc.internal.getNumberOfPages(),
        });
      },
      didDrawPage: function (data) {
        data.settings.margin.top = 54;
      },
      didDrawCell: (data) => {
        generateCustomFirstCellWithScientificName(data, pdf, rowColors);
      },
    });
    tableEndPage = pdf.internal.getNumberOfPages();
    isHeadingRequired(
      tableStartPage,
      tableEndPage,
      backgroundColorForHeading,
      [L.completeListOfSpecies],
      [L.tables.species, L.tables.soibPriority, L.tables.iucn, L.tables.endemicRegion, L.tables.wlpa],
      headerRequiredOnPageNumber
    );
    addPageIfLessSpaceLeft(pdf.previousAutoTable.finalY) && pdf.addPage();
  }

  if (true) {
    pdf.autoTable({
      headStyles: {
        fillColor: [154, 114, 105],
        cellpadding: 4,
        halign: "center",
        cellPadding: 5,
        font: "GandhiFont",
        fontStyle: "bold",
      },
      head: [[L.contributions.heading]],
      body: [],
      font: "GandhiSans-Regular",
      fontStyle: "normal",
      rowPageBreak: "avoid",
      startY:
        completeListOfSpeciesData.length > 0
          ? addPageIfLessSpaceLeft(pdf.previousAutoTable.finalY, "createMargin")
          : 120,
      margin: { right: 40, left: 40 },
    });
    tableStartPage = pdf.internal.getNumberOfPages();
    pdf.autoTable({
      body: observationsList,
      styles: {
        cellPadding: 3,
      },
      rowPageBreak: "avoid",
      startY: removeSpace(pdf.previousAutoTable.finalY),
      alternateRowStyles: {
        fillColor: [200, 216, 220], // Light gray
        font: "GandhiSans-Regular",
        fontStyle: "normal",
      },
      margin: { left: 40, right: 40 },
      didParseCell: function (data) {
        const { row } = data;
        const fillColor = rowColors[row.index % 2];
        if (fillColor && row.section !== "head") {
          data.cell.styles.fillColor = fillColor;
        }
        const doesExist = backgroundColorForHeading.find(
          (item) => item.pageNo === data.doc.internal.getNumberOfPages()
        );
        if (doesExist) {
          const foundIndex = backgroundColorForHeading.indexOf(doesExist);
          backgroundColorForHeading.splice(foundIndex, 1, {
            color: fillColor,
            pageNo: data.doc.internal.getNumberOfPages(),
          });
          return;
        }
        backgroundColorForHeading.push({
          color: fillColor,
          pageNo: data.doc.internal.getNumberOfPages(),
          font: "GandhiSans-Regular",
          fontStyle: "normal",
        });
      },
      didDrawPage: function (data) {
        data.settings.margin.top = 54;
      },
    });
    tableEndPage = pdf.internal.getNumberOfPages();
    isHeadingRequired(
      tableStartPage,
      tableEndPage,
      backgroundColorForHeading,
      [L.contributions.heading],
      [L.tables.species, L.tables.soibPriority, L.tables.iucn, L.tables.endemicRegion, L.tables.wlpa],
      headerRequiredOnPageNumber
    );
  }
  // drawing anything on every page
  const pageCount = pdf.internal.getNumberOfPages(); //Total Page Number
  for (let i = 0; i < pageCount; i++) {
    pdf.setPage(i);
    let pageCurrent = pdf.internal.getCurrentPageInfo().pageNumber; //Current Page
    pdf.setFillColor(218, 184, 48);
    pdf.rect(0, 0, 210, 38, "F");
    pdf.addImage(Logo, "PNG", 3, 3, 20, 16, "hederlogo", "FAST");
    pdf.setFontSize(18);
    pdf.addImage(Myna, "PNG", 3, 20, 18, 5, "myna", "fast");
    // console.log(pdf.getFontList())
    pdf.setFont('GandhiSans-Regular', 'normal')
    pdf.setFontSize(18);
    // Set the font as the default font
    pdf.setFont("GandhiFont", "bold");
    pdf.setTextColor("#ffffff");
    const pdfReportName = (reportName || "").toUpperCase();
    const title =
      pdfLang === "en"
        ? "BIRDS OF " + pdfReportName
        : `${L.birdsOfUpper} ${(localizedReportName || reportName || "").toUpperCase()}`.trim();
    // Leave clear space for SoIB + MYNA logos on the left
    const titleMaxWidth = 152;
    const titleCenterX = 118;
    const titleIsImage = localizer.enabled && needsImageText(title);
    let titleFontSize = titleIsImage ? 16 : 18;
    pdf.setFontSize(titleFontSize);
    let titleLines = [title];
    if (!titleIsImage) {
      while (titleFontSize > 9 && pdf.getTextWidth(title) > titleMaxWidth) {
        titleFontSize -= 0.5;
        pdf.setFontSize(titleFontSize);
      }
      titleLines = pdf.splitTextToSize(title, titleMaxWidth);
      if (titleLines.length > 2) {
        let truncated = title;
        while (truncated.length > 20 && titleLines.length > 2) {
          truncated = truncated.slice(0, -5).trimEnd() + "...";
          titleLines = pdf.splitTextToSize(truncated, titleMaxWidth);
        }
      }
    }
    const titleY = titleIsImage ? 14 : titleLines.length > 1 ? 11 : 18;
    localizer.text(titleLines, titleCenterX, titleY, { align: "center" }, { maxWidth: titleMaxWidth });
    pdf.setFontSize(12);
    if (selectedState !== "") {
      localizer.text(`${L.stateLabel}: ${localizedState}`, 70, 27, "center", { maxWidth: 62 });
      localizer.text(`${L.districtLabel}: ${localizedCounty}`, 140, 27, "center", { maxWidth: 62 });
    }
    pdf.setFontSize(10);
    localizer.text(`${L.dates}: ` + dayjs(startDate).format("DD/MM/YYYY") + " " + "–" + " " + dayjs(endDate).format("DD/MM/YYYY"), pdfLang === "en" ? 183 : 205, 35, pdfLang === "en" ? "center" : "right");
    pdf.setFontSize(12);

    pdf.setFont('GandhiSans-Regular', 'normal')
    if (footerImg && footerImgHeight) {
      pdf.addImage(
        footerImg,
        "PNG",
        0,
        284,
        pdfWidth,
        footerImgHeight,
        "footer",
        "fast"
      );
    }
    pdf.setFontSize(12);
    pdf.setTextColor(255, 255, 255);
    pdf.setFillColor(218, 184, 48);
    pdf.circle(196, 291, 3, "F");
    pageCurrent < 10
      ? pdf.text(pageCurrent.toString(), 195, 292.3)
      : pdf.text(pageCurrent.toString(), 193.8, 292.3);
  }
  headerRequiredOnPageNumber.map((item) => {
    pdf.setPage(item.page);
    item.header !== L.contributions.heading
      ? pdf.autoTable({
        headStyles: {
          fillColor: [154, 114, 105],
          cellPadding: 5,
          halign: "center",
          font: "GandhiFont",
          fontStyle: "bold",
        },
        head: [item.header],
        font: "GandhiFont",
        fontStyle: "bold",
        rowPageBreak: "avoid",
        margin: { top: 30 },
        body: [],
        startY: 40,
      })
      : pdf.autoTable({
        headStyles: {
          fillColor: [154, 114, 105],
          cellPadding: 5,
          halign: "center",
          font: "GandhiFont",
          fontStyle: "bold",
        },
        head: [item.header],
        font: "GandhiFont",
        fontStyle: "bold",
        rowPageBreak: "avoid",
        margin: { top: 30, right: 40, left: 40 },
        body: [],
        startY: 40,
      });
  });
  const pdfName =
    (reportName === "" ? "MYNA Himalyan Birds" : reportName) +
    " " +
    formattedDate;
  // pdf.save(pdfName);
  await lockPdf(pdf, pdfName);
  setPdfDownloadStatus("Completed");
  const handleClick = () => {
    setTimeout(() => {
      setPdfDownloadStatus("Download Pdf");
      setChangeLayoutForReport(false);
    }, 2000);
  };

  handleClick();
};