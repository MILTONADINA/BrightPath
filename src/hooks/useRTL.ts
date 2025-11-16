/**
 * RTL (Right-to-Left) Support Hook
 * Manages RTL layout direction based on language
 */

import { useEffect } from "react";
import { useTranslation } from "react-i18next";

// Languages that use RTL
const RTL_LANGUAGES = ["ar", "he", "fa", "ur"];

export function useRTL() {
  const { i18n } = useTranslation();

  useEffect(() => {
    if (typeof document === "undefined") return;

    const isRTL = RTL_LANGUAGES.includes(i18n.language);
    const html = document.documentElement;

    if (isRTL) {
      html.setAttribute("dir", "rtl");
      html.setAttribute("lang", i18n.language);
    } else {
      html.setAttribute("dir", "ltr");
      html.setAttribute("lang", i18n.language);
    }

    // Update CSS custom properties for RTL
    if (isRTL) {
      html.classList.add("rtl");
    } else {
      html.classList.remove("rtl");
    }
  }, [i18n.language]);

  return {
    isRTL: RTL_LANGUAGES.includes(i18n.language),
    language: i18n.language,
  };
}

