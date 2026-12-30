/**
 * Material UI Theme Configuration — Palette Tokens
 * Marketing-aligned monochrome design: black primary, white backgrounds
 */

import { ThemeOptions, alpha } from '@mui/material/styles';

// ============================================================================
// PALETTE TOKENS — Marketing-aligned monochrome design language
// ============================================================================
export const googlePalette = {
  blue: '#0A0A0A',
  mediumBlue: '#0A0A0A',
  lightBlue: '#F0F0F0',
  red: '#A50E0E',
  mediumRed: '#EA4335',
  lightRed: '#FAD2CF',
  orange: '#E37400',
  yellow: '#FBBC04',
  lightYellow: '#FEEFC3',
  mediumGreen: '#34A853',
  lightGreen: '#CEEAD6',
  deepGreen: '#0D652D',
  grey: '#6B7280',
  lightGrey: '#F8F9FA',
  black: '#0A0A0A',
  white: '#FFFFFF',
} as const;

export const brandColors = {
  microsoft: '#0A0A0A',
  facebook: '#0A0A0A',
  google: '#0A0A0A',
  apple: '#0A0A0A',
  github: '#0A0A0A',
} as const;

export const chartPalette = {
  free: '#94a3b8',
  basic: '#3b82f6',
  pro: '#8b5cf6',
  enterprise: '#f59e0b',
  default: '#6b7280',
  printBackground: '#f9f9f9',
  printHeaderBg: '#f2f2f2',
} as const;

// ============================================================================
// LIGHT THEME
// ============================================================================
export const lightPalette: ThemeOptions['palette'] = {
  mode: 'light',
  primary: { main: '#0A0A0A', light: '#F0F0F0', dark: '#000000', contrastText: '#FFFFFF' },
  secondary: { main: '#6B7280', light: '#F3F4F6', dark: '#374151', contrastText: '#FFFFFF' },
  // FR-018 / BP-UX-THEME-CONTRACT-001: status tokens are used as text and as
  // filled-control text. Light values are darkened until each passes 4.5:1
  // (error #EA4335 was 3.92:1 on white; warning #FBBC04 1.71:1; success #34A853
  // 3.06:1). Measured by theme-contrast in src/tests/ux-theme-status-contrast.test.ts.
  error: { main: '#C5221F', light: googlePalette.lightRed, dark: googlePalette.red, contrastText: googlePalette.white },
  warning: { main: '#8F5B00', light: googlePalette.lightYellow, dark: googlePalette.orange, contrastText: googlePalette.white },
  info: { main: '#6B7280', light: '#F3F4F6', dark: '#374151', contrastText: '#FFFFFF' },
  success: { main: '#1E7E34', light: googlePalette.lightGreen, dark: googlePalette.deepGreen, contrastText: googlePalette.white },
  grey: { 50: '#FAFAFA', 100: '#F8F9FA', 200: '#EEEEEE', 300: '#E0E0E0', 400: '#BDBDBD', 500: '#6B7280', 600: '#757575', 700: '#616161', 800: '#424242', 900: '#0A0A0A' },
  background: { default: '#FFFFFF', paper: '#FFFFFF' },
  // text.secondary: #646B77 (was #6B7280). Darkened minimally so 12px
  // captions meet WCAG AA 4.5:1 not just on white (5.37:1) but also on the
  // action.hover/light-grey #f5f5f5 surfaces (4.92:1 vs 4.43:1 before).
  text: { primary: '#0A0A0A', secondary: '#646B77', disabled: alpha('#0A0A0A', 0.38) },
  divider: 'rgba(0,0,0,0.08)',
  action: {
    active: alpha('#0A0A0A', 0.54), hover: alpha('#0A0A0A', 0.04),
    selected: alpha('#0A0A0A', 0.08), disabled: alpha('#0A0A0A', 0.26),
    disabledBackground: alpha('#0A0A0A', 0.12),
  },
};

// ============================================================================
// DARK THEME
// ============================================================================
export const darkPalette: ThemeOptions['palette'] = {
  mode: 'dark',
  primary: { main: '#E8EAED', light: '#F0F0F0', dark: '#BDBDBD', contrastText: '#0A0A0A' },
  secondary: { main: '#9AA0A6', light: '#E8EAED', dark: '#6B7280', contrastText: '#0A0A0A' },
  error: { main: googlePalette.mediumRed, light: googlePalette.lightRed, dark: googlePalette.red, contrastText: '#0A0A0A' },
  warning: { main: googlePalette.yellow, light: googlePalette.lightYellow, dark: googlePalette.orange, contrastText: googlePalette.black },
  info: { main: '#9AA0A6', light: '#E8EAED', dark: '#6B7280', contrastText: '#0A0A0A' },
  success: { main: googlePalette.mediumGreen, light: googlePalette.lightGreen, dark: googlePalette.deepGreen, contrastText: '#0A0A0A' },
  grey: { 50: '#FAFAFA', 100: googlePalette.lightGrey, 200: '#EEEEEE', 300: '#E0E0E0', 400: '#BDBDBD', 500: googlePalette.grey, 600: '#757575', 700: '#616161', 800: '#424242', 900: googlePalette.black },
  background: { default: '#111111', paper: '#1A1A1A' },
  text: { primary: '#E8EAED', secondary: '#9AA0A6', disabled: alpha(googlePalette.white, 0.38) },
  divider: alpha(googlePalette.white, 0.12),
  action: {
    active: alpha(googlePalette.white, 0.54), hover: alpha(googlePalette.white, 0.08),
    selected: alpha(googlePalette.white, 0.16), disabled: alpha(googlePalette.white, 0.26),
    disabledBackground: alpha(googlePalette.white, 0.12),
  },
};
