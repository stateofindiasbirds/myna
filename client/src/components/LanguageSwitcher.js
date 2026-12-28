import React from "react";
import { FormControl, Select, MenuItem, InputLabel } from "@mui/material";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, normalizeLanguage } from "../i18n";

function LanguageSwitcher({ size = "small", fullWidth = true, compact = false }) {
  const { t, i18n } = useTranslation();
  const current = normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  return (
    <FormControl fullWidth={fullWidth} size={size} sx={compact ? { minWidth: 120 } : undefined}>
      {!compact && <InputLabel id="myna-language-label">{t("language")}</InputLabel>}
      <Select
        labelId="myna-language-label"
        id="myna-language-select"
        value={current}
        label={compact ? undefined : t("language")}
        onChange={(e) => i18n.changeLanguage(normalizeLanguage(e.target.value))}
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <MenuItem key={lang.code} value={lang.code}>
            {lang.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

export default LanguageSwitcher;
