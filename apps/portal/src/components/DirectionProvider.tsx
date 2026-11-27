import { ReactNode, useEffect, useMemo, useState } from "react";
import { ThemeProvider as MuiThemeProvider } from "@mui/material/styles";
import { CacheProvider } from "@emotion/react";
import { createCspEmotionCache } from "@/lib/csp-emotion-cache";
import { prefixer } from "stylis";
import rtlPlugin from "stylis-plugin-rtl";
import i18n from "@/i18n/config";
import { createAppTheme } from "@/theme/muiTheme";
import { fetchTenantConfigTable } from "@/lib/api/tenant";
import { currentWebSessionPrincipal, onWebSessionChange } from "@/lib/api/auth/web-session";
import type { TenantBranding } from "@/theme/muiTheme";

/**
 * RTL-aware theme provider (audit F-029).
 *
 * Previously the MUI theme baked `direction` at module-eval time, so switching
 * to Arabic flipped the `dir` attribute but left `theme.direction` frozen at
 * 'ltr'. This component:
 *   1. subscribes to i18next `languageChanged`,
 *   2. flips document.dir / html lang reactively,
 *   3. re-creates the MUI theme with the active direction (no longer frozen),
 *   4. swaps the emotion cache so sx/styled margin+padding physically mirror in
 *      RTL via stylis-plugin-rtl (the full sx-mirroring the theme alone can't do).
 */
function dirFor(lng: string): "ltr" | "rtl" {
  return lng === "ar" ? "rtl" : "ltr";
}

// Two emotion caches, created once: LTR (prefixer only) and RTL (prefixer +
// stylis-plugin-rtl, which rewrites left/right + margin/padding to mirror).
const ltrCache = createCspEmotionCache({ key: "mui", stylisPlugins: [prefixer] });
const rtlCache = createCspEmotionCache({
  key: "mui-rtl",
  stylisPlugins: [prefixer, rtlPlugin],
});

export function DirectionProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<string>(i18n.language || "en");
  const [tenantBranding, setTenantBranding] = useState<TenantBranding>();

  useEffect(() => {
    let active = true;
    // Tenant branding is a session-bound read (organization/config/detailed is
    // guarded server-side). This provider wraps the public routes too, so it
    // reads only once the BFF reports a principal: an anonymous visitor on
    // /reset-password must never send it (feature-05 FR-003, US-05.3).
    let loadedFor: string | null = null;
    const load = (userId: string | null) => {
      if (userId === loadedFor) return;
      loadedFor = userId;
      // A shared device: the next principal never sees the previous tenant's
      // branding, and a late answer for an earlier principal is discarded.
      setTenantBranding(undefined);
      if (userId === null) return;
      void fetchTenantConfigTable()
        .then((config: unknown) => {
          if (!active || loadedFor !== userId || !config || typeof config !== "object") return;
          const stored = config as Record<string, unknown>;
          setTenantBranding({
            primaryColor: typeof stored.primary_color === "string" ? stored.primary_color : undefined,
            secondaryColor: typeof stored.secondary_color === "string" ? stored.secondary_color : undefined,
          });
        })
        .catch(() => {
          // Authentication/bootstrap errors retain the neutral theme; they are
          // surfaced by the owning auth route rather than fabricated as branding.
        });
    };
    load(currentWebSessionPrincipal()?.userId ?? null);
    const unsubscribe = onWebSessionChange((_event, principal) => load(principal?.userId ?? null));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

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
    () => createAppTheme("light", tenantBranding, direction),
    [direction, tenantBranding],
  );

  const cache = direction === "rtl" ? rtlCache : ltrCache;

  return (
    <CacheProvider value={cache}>
      <MuiThemeProvider theme={theme}>{children}</MuiThemeProvider>
    </CacheProvider>
  );
}
