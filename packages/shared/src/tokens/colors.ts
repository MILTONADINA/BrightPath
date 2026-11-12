/**
 * BrightPath Brand Design Tokens — Colors
 * Shared across web (MUI theme) and native (Flutter ThemeData)
 *
 * Status and text colours come from the semantic light variant so the brand
 * set never carries a second, inaccessible copy of them (FR-011). Theme code
 * should read `semanticColors` directly for light/dark/high-contrast.
 */
import { semanticColors } from './semantic';

const light = semanticColors.light;

export const colors = {
  primary: '#0066CC',
  primaryDark: '#004A99',
  secondary: '#00A86B',
  error: light.error,
  warning: light.warning,
  info: light.info,
  success: light.success,
  textPrimary: light.onSurface,
  textSecondary: light.onSurfaceVariant,
  background: light.surface,
  backgroundSecondary: light.surfaceContainer,
  border: '#D1D5DB',
} as const;
