import i18n, { normalizeLanguage } from "./index";
import { localizePlace } from "./geographyNames";
import { localizeBirdName } from "./birdNames";

/** Snapshot of report UI/PDF strings for the active (or given) language. */
export function getReportLabels(lng = i18n.language) {
  const language = normalizeLanguage(lng);
  const t = (key, options) => i18n.t(key, { lng: language, ...options });
  return {
    birdsOf: t("report.birdsOf"),
    birdsOfUpper: t("report.birdsOfUpper"),
    stateLabel: t("report.stateLabel"),
    districtLabel: t("report.districtLabel"),
    dates: t("report.dates"),
    speciesDetails: t("report.speciesDetails"),
    noDataFound: t("report.noDataFound"),
    iucnRedList: t("report.iucnRedList"),
    seasonalChart: t("report.seasonalChart"),
    mostCommonSpecies: t("report.mostCommonSpecies"),
    heatmap: t("report.heatmap"),
    completeListOfSpecies: t("report.completeListOfSpecies"),
    dataContributions: t("report.dataContributions"),
    area: t("report.area"),
    buffer: t("report.buffer"),
    highlights: {
      total: t("highlights.total"),
      totalDesc: t("highlights.totalDesc"),
      migratory: t("highlights.migratory"),
      migratoryDesc: t("highlights.migratoryDesc"),
      threatened: t("highlights.threatened"),
      threatenedDesc: t("highlights.threatenedDesc"),
      highPriority: t("highlights.highPriority"),
      highPriorityDesc: t("highlights.highPriorityDesc"),
      scheduleI: t("highlights.scheduleI"),
      scheduleIDesc: t("highlights.scheduleIDesc"),
      endemic: t("highlights.endemic"),
      endemicDesc: t("highlights.endemicDesc"),
      soibConservation: t("highlights.soibConservation"),
      citesAppendix: t("highlights.citesAppendix"),
      cmsAppendix: t("highlights.cmsAppendix"),
      species: t("highlights.species"),
    },
    iucn: {
      criticallyEndangered: t("iucn.criticallyEndangered"),
      endangered: t("iucn.endangered"),
      vulnerable: t("iucn.vulnerable"),
      nearThreatened: t("iucn.nearThreatened"),
    },
    tables: {
      soibHighPriority: t("tables.soibHighPriority"),
      iucnRedlistSpecies: t("tables.iucnRedlistSpecies"),
      endemicSpecies: t("tables.endemicSpecies"),
      waterbirdCongregations: t("tables.waterbirdCongregations"),
      species: t("tables.species"),
      iucnStatus: t("tables.iucnStatus"),
      endemicRegion: t("tables.endemicRegion"),
      frequencyOfReporting: t("tables.frequencyOfReporting"),
      yearOfLatestReport: t("tables.yearOfLatestReport"),
      highestCount: t("tables.highestCount"),
      onePercentBiogeographic: t("tables.onePercentBiogeographic"),
      yearOfReport: t("tables.yearOfReport"),
      soibPriority: t("tables.soibPriority"),
      iucn: t("tables.iucn"),
      wlpa: t("tables.wlpa"),
      topHotspots: t("tables.topHotspots"),
      noOfSpecies: t("tables.noOfSpecies"),
    },
    contributions: {
      heading: t("contributions.heading"),
      observations: t("contributions.observations"),
      lists: t("contributions.lists"),
      uniqueLists: t("contributions.uniqueLists"),
      hours: t("contributions.hours"),
      observers: t("contributions.observers"),
      tooltip: t("contributions.tooltip"),
    },
    pdf: {
      creatingLayout: t("pdf.creatingLayout"),
      completed: t("pdf.completed"),
      downloadPdf: t("pdf.downloadPdf"),
    },
  };
}

export function displayState(name, lng = i18n.language) {
  return localizePlace(name, lng, "state");
}

export function displayDistrict(name, lng = i18n.language) {
  return localizePlace(name, lng, "district");
}

export function displayLocality(name, lng = i18n.language) {
  return localizePlace(name, lng, "locality");
}

export function displayBirdName(scientificName, englishName, lng = i18n.language) {
  return localizeBirdName(scientificName, englishName, lng);
}
