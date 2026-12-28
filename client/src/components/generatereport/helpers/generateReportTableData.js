// import { jsPDF } from "jspdf";
// const pdf = new jsPDF({ format: "a4" });
// import html2pdf from 'html2pdf.js';
import { localizeBirdName } from "../../../i18n/birdNames";
import { localizeCategoryLabel } from "../../../i18n/categoryLabels";
import { displayLocality } from "../../../i18n/reportLabels";
import i18n from "../../../i18n";

const catLabel = (value, language = "en") =>
  localizeCategoryLabel(value, (key) => i18n.t(key, { lng: language }));

const generateCorrectPerentage=(value)=>
{
  const percentageValue=parseInt(value.slice(0,1))
  if (percentageValue<1) {
    return "<1%"
  }
  return value
}

const getDate = (value)=>{
  try {
      var dateParts = value.split('-');
      var date = new Date(dateParts[2], dateParts[1] - 1, dateParts[0]);
      var year = String(date.getFullYear());
      return year;
  } catch (error) {
    console.log(error);
  }
}

const birdCell = (item, language = "en") =>
  localizeBirdName(
    item.indiaChecklistScientificName,
    item.indiaChecklistCommonName,
    language
  ) +
  "\n" +
  item.indiaChecklistScientificName;

export const generateIUCNData = (data, language = "en") => {
  try {
    let array = [];
    data.map((item) => {
      return array.push([
        birdCell(item, language),
        catLabel(item.region, language),
        generateCorrectPerentage(item.percentage),
        // i have add this below line for extra column
        // generateCorrectPerentage(item.percentage),
         getDate(item.observationDate),
         item.samplingEventIdentifier

      ]);
    });
    return array;
  } catch(err) {
    console.log(err)
    return [["Some Error Occured"]];
  }
};


export const generateSOIBData = (data, language = "en") => {
  try {
    let array = [];
    data.map((item) => {
      return array.push([
        birdCell(item, language),
        // item?.region,
        generateCorrectPerentage(item.percentage),
        // i have add this below line for extra column
        // generateCorrectPerentage(item.percentage),
       getDate(item.observationDate),
       item.samplingEventIdentifier

      ]);
    });
    return array;
  } catch(err) {
    console.log(err)
    return [["Some Error Occured"]];
  }
};

export const generateEndemicData = (data, language = "en") => {
  try {
    let array = [];
    data.map((item) => {
      return array.push([
        birdCell(item, language),
        item.region,
        generateCorrectPerentage(item.percentage),
        // generateCorrectPerentage(item.percentage),
        getDate(item.observationDate),
        item.samplingEventIdentifier

      ]);
    });
    return array;
  } catch(err) {
    console.log(err)
    return [["Some Error Occured"]];
  }
};
export const generateWaterBirdCongregationData = (data, language = "en") => {
  try {
    let array = [];
    data.map((item) => {
      return array.push([
        birdCell(item, language),
        item.highestCongregation+" ("+item.maxObservationCount+"%)",
        item.onePercentBiographicPopulation,
        getDate(item.observationDate),
        item.samplingEventIdentifier

      ]);
    });
    return array;
  } catch(err) {
    console.log(err)
    return [["Some Error Occured"]];
  }
};

export const localizeCategory = catLabel;

export const generateObservationList=(data, labels)=>{
  try {
    let array = [];
    const c = labels?.contributions;
    data?.numberOfObservations&& array.push([c?.observations || "Number of Observations",data.numberOfObservations])
    data?.numberOfList&& array.push([c?.lists || "Number of Lists",data.numberOfList])
    data?.numberOfUniqueLists&& array.push([c?.uniqueLists || "Number of Unique Lists",data.numberOfUniqueLists])
    data?.totalNumberOfHours&& array.push([c?.hours || "Number of Hours of Birding",data.totalNumberOfHours])
    data?.totalNumberOfObservers&&  array.push([c?.observers || "Number of Observers",data.totalNumberOfObservers])
    return array;
  } catch(err) {
    console.log(err)
    return [["Some Error Occured"]];
  }
}
export const generateCompleteListOfSpeciesData = (data, language = "en") => {
  try {
    let array = [];
    data.map((item) => {
      return array.push([
        birdCell(item, language),
        catLabel(item.soibConcernStatus, language),
        catLabel(item.iucnCategory, language),
        item.endemicRegion,
        item.wpaSchedule,
      ]);
    });
    return array;
  } catch(err) {
    console.log(err)
    return [["Some Error Occured"]];
  }
};
export const removeSpace = (previousTableYAxis) => {
  return previousTableYAxis;
};
export const addPageIfLessSpaceLeft = (previousTableYAxis, useCase) => {
  if (useCase = "createMargin") {
    if (previousTableYAxis > 225) {
      return 40;
    } else {
      return 40;
    }
  }
  if (previousTableYAxis > 225) {
    return true;
  }
  return false;
};
export const generateHotspotData = (data, language = "en") => {
  try {
    let array = [];
    if (data.length < 1) {
      array.push(["No Data Available"]);
    }
    data.map((item, index) => {
      return array.push([displayLocality(item.locality, language), item.count]);
    });
    return array;
  } catch(err) {
    console.log(err)
    return [["Some Error Occured"]];
  }
};

export const isHeadingRequired = (
  start,
  end,
  color,
  header,
  headings,
  headerRequiredOnPageNumber
) => {
  if (start === end) {
    return [];
  } else {
    for (let i = start + 1; i <= end; i++) {
      headerRequiredOnPageNumber.push({
        page: i,
        header: header,
        headings: headings,
        color: color,
      });
    }
  }
};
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
export const formattedDate = () => {
  const today = new Date();
  return (
    today.getDate() +
    " " +
    monthNames[today.getMonth()] +
    " " +
    today.getFullYear()
  );
};
export const generateCustomFirstCellWithScientificName = (
  data,
  pdf,
  rowColors
) => {
  if (
    data.section === "body" &&
    data.column.index === 0 &&
    data.cell.text.length > 1
  ) {
    const { row } = data;
    const fillColor = rowColors[row.index % 2];
    if (fillColor && row.section !== "head") {
      pdf.setFillColor(fillColor);
    }
    pdf.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
    pdf.text(data.cell.text[0], data.cell.x + 3, data.cell.y + 7);

    pdf.setFont("helvetica", "italic");
    pdf.text(data.cell.text[1], data.cell.x + 3, data.cell.y + 11);
    pdf.setFont("helvetica", "normal");
  }
};


export const createHyperlinkForYear = ( pdf, data,rowColors) => {
  if (
    data.section === "body" &&
    data.column.index === 3 
  ){
    const { row } = data;
    const fillColor = rowColors[row.index % 2];
    if (fillColor && row.section !== "head") {
      pdf.setFillColor(fillColor);
    }
    const cellValue=data.row?.raw[4]

    const hyperlinkText = data.cell.text;
    pdf.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
    pdf.setTextColor(23, 118, 252);
    pdf.textWithLink(hyperlinkText,data.cell.x + 3, data.cell.y + 7,{ url: `https://ebird.org/checklist/${cellValue}` });
  }
 
};
export const createHyperlinkForYearSoib = ( pdf, data,rowColors) => {
  if (
    data.section === "body" &&
    data.column.index === 2 
  ){
    const { row } = data;
    const fillColor = rowColors[row.index % 2];
    if (fillColor && row.section !== "head") {
      pdf.setFillColor(fillColor);
    }
    const cellValue=data.row?.raw[3]

    const hyperlinkText = data.cell.text;
    pdf.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
    pdf.setTextColor(23, 118, 252);
    pdf.textWithLink(hyperlinkText,data.cell.x + 3, data.cell.y + 7,{ url: `https://ebird.org/checklist/${cellValue}` });
  }
 
};

