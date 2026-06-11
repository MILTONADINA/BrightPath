import { ReactNode, useEffect, useMemo, useState } from "react";
import { ThemeProvider as MuiThemeProvider } from "@mui/material/styles";
import i18n from "@/i18n/config";
import { createAppTheme } from "@/theme/muiTheme";

/**
 * RTL-aware theme provider (audit F-029).
 *
 * Previously the MUI theme baked `direction` at module-eval time, so switching
 * to Arabic flipped the `dir` attribute but left `theme.direction` frozen at
 * 'ltr'. This component:
 *   1. subscribes to i18next `languageChanged`,
 *   2. flips document.dir / html lang reactively,
 *   3. re-creates the MUI theme with the active direction (no longer frozen),
 *      which drives MUI's logical-property handling for the active direction.
 *
 * NOTE: full sx margin/padding mirroring additionally needs an emotion
 * `CacheProvider` wired with `stylis-plugin-rtl`. Those packages
 * (`@emotion/cache`, `stylis`, `stylis-plugin-rtl`) are declared in
 * package.json but could not be installed in the Windows monorepo this was
 * authored on; the cache wiring is added once the orchestrator runs
 * `npm install` on Linux. See findings register F-029.
 */
function dirFor(lng: string): "ltr" | "rtl" {
  return lng === "ar" ? "rtl" : "ltr";
}

export function DirectionProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<string>(i18n.language || "en");

  useEffect(() => {
    const onChange = (lng: string) => setLanguage(lng);
    i18n.on("languageChanged", onChange);
    return () => {
      i18n.off("languageChanged", onChange);
    };
  }, []);

  const direction = dirFor(language);

  useEffect(() => {
    document.documentElement.dir = direction;
    document.documentElement.lang = language;
  }, [direction, language]);

  const theme = useMemo(
    () => createAppTheme("light", undefined, direction),
    [direction],
  );

  return <MuiThemeProvider theme={theme}>{children}</MuiThemeProvider>;
}
