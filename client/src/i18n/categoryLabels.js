/** Localize English API/DB enum labels shown in the report UI. */
const CATEGORY_KEYS = {
  "High Priority": "highlights.highPriority",
  "Moderate Priority": "categories.moderatePriority",
  "Appendix I": "categories.appendixI",
  "Appendix II": "categories.appendixII",
  "Critically Endangered": "iucn.criticallyEndangered",
  Endangered: "iucn.endangered",
  Vulnerable: "iucn.vulnerable",
  "Near Threatened": "iucn.nearThreatened",
};

export function localizeCategoryLabel(englishLabel, t) {
  if (!englishLabel || !t) return englishLabel || "";
  const key = CATEGORY_KEYS[englishLabel];
  return key ? t(key) : englishLabel;
}
