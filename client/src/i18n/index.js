import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import hi from "./locales/hi.json";
import ta from "./locales/ta.json";
import te from "./locales/te.json";
import kn from "./locales/kn.json";
import ml from "./locales/ml.json";
import mr from "./locales/mr.json";
import bn from "./locales/bn.json";
import gu from "./locales/gu.json";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "ta", label: "தமிழ்" },
  { code: "te", label: "తెలుగు" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "ml", label: "മലയാളം" },
  { code: "mr", label: "मराठी" },
  { code: "bn", label: "বাংলা" },
  { code: "gu", label: "ગુજરાતી" },
];

const STORAGE_KEY = "myna_language";
const SUPPORTED_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

export function normalizeLanguage(lng) {
  if (!lng) return "en";
  const base = String(lng).split("-")[0].toLowerCase();
  return SUPPORTED_CODES.includes(base) ? base : "en";
}

const savedLanguage = normalizeLanguage(
  (typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY)) || "en"
);

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    ta: { translation: ta },
    te: { translation: te },
    kn: { translation: kn },
    ml: { translation: ml },
    mr: { translation: mr },
    bn: { translation: bn },
    gu: { translation: gu },
  },
  lng: savedLanguage,
  fallbackLng: "en",
  supportedLngs: SUPPORTED_CODES,
  nonExplicitSupportedLngs: true,
  interpolation: { escapeValue: false },
});

i18n.on("languageChanged", (lng) => {
  const normalized = normalizeLanguage(lng);
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, normalized);
    document.documentElement.lang = normalized;
  }
});

if (typeof document !== "undefined") {
  document.documentElement.lang = savedLanguage;
}

export default i18n;
