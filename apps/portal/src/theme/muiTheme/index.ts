/**
 * Material UI Theme Configuration
 * Marketing-aligned monochrome design: black primary, white backgrounds
 *
 * RULES:
 * - NO hardcoded hex colors in components - use theme tokens only
 * - All colors come from this theme or tenant branding
 * - CSS variables enabled for fast theme switching
 */

import { createTheme, ThemeOptions } from '@mui/material/styles';
import { googlePalette, brandColors, chartPalette, lightPalette, darkPalette } from './palette';
import { typography } from './typography';
import { getComponentOverrides } from './components';

export { googlePalette, brandColors, chartPalette };

// ============================================================================
// THEME FACTORY
// ============================================================================
export interface TenantBranding {
  primaryColor?: string;
  secondaryColor?: string;
  logo?: string;
}

/**
 * Creates an MUI theme with Google-inspired design
 * @param mode - 'light' or 'dark'
 * @param tenantBranding - Optional tenant branding overrides
 */
export const createAppTheme = (
  mode: 'light' | 'dark' = 'light',
  tenantBranding?: TenantBranding,
  direction?: 'ltr' | 'rtl'
) => {
  const basePalette = mode === 'light' ? lightPalette : darkPalette;

  // Apply tenant branding overrides if provided
  const palette: ThemeOptions['palette'] = {
    ...basePalette,
    ...(tenantBranding?.primaryColor && {
      primary: {
        ...basePalette.primary,
        main: tenantBranding.primaryColor,
      },
    }),
    ...(tenantBranding?.secondaryColor && {
      secondary: {
        ...basePalette.secondary,
        main: tenantBranding.secondaryColor,
      },
    }),
  };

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
    components: getComponentOverrides(mode),
  });
};

// Default themes
export const lightTheme = createAppTheme('light');
export const darkTheme = createAppTheme('dark');

// Alias for App.tsx compatibility
export const muiTheme = lightTheme;

export default lightTheme;
