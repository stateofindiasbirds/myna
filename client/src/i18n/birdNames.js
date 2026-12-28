/**
 * Vernacular bird common names keyed by India Checklist scientific name.
 * Falls back to indiaChecklistCommonName (English) when missing.
 * Extend this catalog with partner-provided regional names.
 */
export const birdVernacularNames = {
  "Gallus gallus": {
    hi: "लाल जंगली मुर्गा",
    ta: "சிவப்புக் காட்டுக்கோழி",
    te: "ఎర్ర అడవి కోడి",
    kn: "ಕೆಂಪು ಕಾಡುಕೋಳಿ",
    ml: "ചുവന്ന കാട്ടുകോഴി",
    mr: "लाल रानकोंबडा",
    bn: "লাল বনমোরগ",
    gu: "લાલ જંગલી મરઘો",
  },
  "Passer domesticus": {
    hi: "घरेलू गौरैया",
    ta: "வீட்டுச்சிட்டு",
    te: "ఇంటి పిచ్చుక",
    kn: "ಮನೆ ಗುಬ್ಬಿ",
    ml: "വീട്ടുകുരുവി",
    mr: "घरचा चिमणा",
    bn: "ঘরচড়াই",
    gu: "ઘરેલું ચકલી",
  },
  "Corvus splendens": {
    hi: "घर कौआ",
    ta: "வீட்டுக்காகம்",
    te: "ఇంటి కాకి",
    kn: "ಮನೆ ಕಾಗೆ",
    ml: "വീട്ടുകാക്ക",
    mr: "घर कावळा",
    bn: "বাড়ির কাক",
    gu: "ઘર કાગડો",
  },
  "Pavo cristatus": {
    hi: "मोर",
    ta: "மயில்",
    te: "నెమలి",
    kn: "ನವಿಲು",
    ml: "മയിൽ",
    mr: "मोर",
    bn: "ময়ূর",
    gu: "મોર",
  },
  "Egretta garzetta": {
    hi: "छोटा सफेद बगुला",
    ta: "சின்ன வெள்ளை கொக்கு",
    te: "చిన్న తెల్ల కొంగ",
    kn: "ಚಿಕ್ಕ ಬಿಳಿ ಬಕ",
    ml: "ചെറിയ വെള്ളക്കൊക്ക്",
    mr: "छोटा पांढरा बगळा",
    bn: "ছোট সাদা বক",
    gu: "નાનો સફેદ બગલો",
  },
  "Bubulcus ibis": {
    hi: "गाय बगुला",
    ta: "மாட்டுக் கொக்கு",
    te: "ఆవు కొంగ",
    kn: "ಹಸು ಬಕ",
    ml: "പശുക്കൊക്ക്",
    mr: "गाय बगळा",
    bn: "গরু বক",
    gu: "ગાય બગલો",
  },
  "Acridotheres tristis": {
    hi: "मैना",
    ta: "நாட்டு மைனா",
    te: "పిట్ట",
    kn: "ಮೈನಾ",
    ml: "മൈന",
    mr: "साळुंखी",
    bn: "শালিক",
    gu: "મૈના",
  },
  "Psittacula krameri": {
    hi: "तोता",
    ta: "பச்சைக்கிளி",
    te: "చిలక",
    kn: "ಗಿಳಿ",
    ml: "തത്ത",
    mr: "पोपट",
    bn: "টিয়া",
    gu: "પોપટ",
  },
};

/**
 * @param {string} scientificName
 * @param {string} englishCommonName
 * @param {string} language
 */
export function localizeBirdName(
  scientificName,
  englishCommonName,
  language = "en"
) {
  if (!language || language === "en") {
    return englishCommonName || scientificName || "";
  }
  const vernacular = birdVernacularNames[scientificName]?.[language];
  return vernacular || englishCommonName || scientificName || "";
}
