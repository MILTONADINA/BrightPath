/**
 * Material UI Theme Configuration
 * Marketing-aligned monochrome design: black primary, white backgrounds
 *
 * RULES:
 * - NO hardcoded hex colors in components - use theme tokens only
 * - All colors come from this theme or tenant branding
 * - CSS variables enabled for fast theme switching
 * - Surface, text, status (success/warning/error/info) and focus colours come
 *   from the shared semantic tokens (@brightpath/shared/tokens, FR-011) for
 *   light, dark and high-contrast; palette.ts supplies only the neutral
 *   brand scales (grey, action washes, secondary) that have no semantic role.
 * - The theme imports no storage, auth or session module (US-41.6).
 */

import { createTheme, ThemeOptions } from '@mui/material/styles';
import {
  semanticColors,
  type SemanticColorSet,
  type SemanticThemeVariant,
} from '@brightpath/shared/tokens';
import { googlePalette, brandColors, chartPalette, lightPalette, darkPalette } from './palette';
import { typography } from './typography';
import { getComponentOverrides } from './components';

export { googlePalette, brandColors, chartPalette };

declare module '@mui/material/styles' {
  interface Palette {
    /** Keyboard focus indicator colour (>= 3:1 against every surface). */
    focus: Palette['primary'];
  }
  interface PaletteOptions {
    focus?: PaletteOptions['primary'];
  }
}

// ============================================================================
// THEME FACTORY
// ============================================================================
export interface TenantBranding {
  primaryColor?: string;
  secondaryColor?: string;
  logo?: string;
}

/** 'light' | 'dark' | 'high_contrast' — the shared semantic variants. */
export type AppThemeVariant = SemanticThemeVariant;

/** MUI only knows light/dark; high contrast is a light-based scheme. */
export const muiModeFor = (variant: AppThemeVariant): 'light' | 'dark' =>
  variant === 'dark' ? 'dark' : 'light';

type StatusRole = 'success' | 'warning' | 'error' | 'info';
type StatusOnRole = 'onSuccess' | 'onWarning' | 'onError' | 'onInfo';

const statusColor = (
  tokens: SemanticColorSet,
  role: StatusRole,
  onRole: StatusOnRole,
  highContrast: boolean,
) => ({
  main: tokens[role],
  contrastText: tokens[onRole],
  // MUI derives light/dark tints from main; the old palette.ts tints belonged
  // to different mains. High contrast pins them to main so no derived tint can
  // drop below the token's contrast.
  ...(highContrast && { light: tokens[role], dark: tokens[role] }),
});

/**
 * Palette for a semantic variant: neutral scales from palette.ts, every
 * semantic role from the shared tokens.
 */
export const semanticPalette = (variant: AppThemeVariant): ThemeOptions['palette'] => {
  const tokens = semanticColors[variant];
  const mode = muiModeFor(variant);
  const base = mode === 'dark' ? darkPalette : lightPalette;
  const highContrast = variant === 'high_contrast';

  return {
    ...base,
    mode,
    primary: {
      ...(base?.primary as object),
      main: tokens.primary,
      contrastText: tokens.onPrimary,
      ...(highContrast && { light: tokens.primary, dark: tokens.primary }),
    },
    success: statusColor(tokens, 'success', 'onSuccess', highContrast),
    warning: statusColor(tokens, 'warning', 'onWarning', highContrast),
    error: statusColor(tokens, 'error', 'onError', highContrast),
    info: statusColor(tokens, 'info', 'onInfo', highContrast),
    focus: { main: tokens.focus, light: tokens.focus, dark: tokens.focus, contrastText: tokens.surface },
    // MUI elevates paper with shadow in light schemes and with tone in dark
    // ones, so only dark paper takes the container tone (as before, #1A1A1A).
    background: {
      default: tokens.surface,
      paper: mode === 'dark' ? tokens.surfaceContainer : tokens.surface,
    },
    text: {
      ...(base?.text ?? {}),
      primary: tokens.onSurface,
      secondary: tokens.onSurfaceVariant,
    },
    ...(highContrast && { divider: tokens.onSurface }),
  };
};

const withTenantBranding = (
  palette: ThemeOptions['palette'],
  variant: AppThemeVariant,
  tenantBranding?: TenantBranding,
): ThemeOptions['palette'] => {
  // High contrast is an accessibility preference: tenant brand colours are not
  // contrast-checked, so they never override it.
  if (variant === 'high_contrast' || !tenantBranding) return palette;
  return {
    ...palette,
    ...(tenantBranding.primaryColor && {
      primary: { ...(palette?.primary as object), main: tenantBranding.primaryColor },
    }),
    ...(tenantBranding.secondaryColor && {
      secondary: { ...(palette?.secondary as object), main: tenantBranding.secondaryColor },
    }),
  };
};

/**
 * Creates an MUI theme from the shared semantic tokens.
 * @param mode - 'light', 'dark' or 'high_contrast'
 * @param tenantBranding - Optional tenant branding overrides (ignored for high contrast)
 */
export const createAppTheme = (
  mode: AppThemeVariant = 'light',
  tenantBranding?: TenantBranding,
  direction?: 'ltr' | 'rtl'
) => {
  const palette = withTenantBranding(semanticPalette(mode), mode, tenantBranding);

  // Direction is passed in explicitly (from the active i18n language) so it is
  // NOT frozen at module-eval time. Falls back to the live document dir for
  // backward-compat with callers that don't pass it. (audit F-029)
  const resolvedDirection =
    direction ?? (document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr');

  return createTheme({
    cssVariables: true,
    direction: resolvedDirection,
    palette,
    typography,
    shape: { borderRadius: 4 },
    spacing: 8,
    components: getComponentOverrides(muiModeFor(mode), semanticColors[mode].focus),
  });
};

// Default themes
export const lightTheme = createAppTheme('light');
export const darkTheme = createAppTheme('dark');
export const highContrastTheme = createAppTheme('high_contrast');

// Alias for App.tsx compatibility
export const muiTheme = lightTheme;

export default lightTheme;
