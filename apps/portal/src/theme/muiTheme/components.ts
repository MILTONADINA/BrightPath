/**
 * Component Overrides — refined monochrome design language.
 *
 * Built on restraint: flat surfaces, hairline borders, a soft layered shadow
 * scale, and quiet micro-interactions. Two cross-cutting upgrades cascade to
 * every screen: (1) accessible :focus-visible rings on interactive elements
 * (keyboard nav + WCAG 2.4.7, never shown on mouse click); (2) touch-friendly
 * ~40px targets so the same components feel right on phones and laptops.
 */

import { ThemeOptions, alpha } from '@mui/material/styles';
import { googlePalette } from './palette';

export const getComponentOverrides = (
  mode: 'light' | 'dark',
  focusColor?: string,
): ThemeOptions['components'] => {
  const light = mode === 'light';
  const ink = light ? googlePalette.black : '#E8EAED';
  const hairline = light ? 'rgba(0,0,0,0.09)' : alpha(googlePalette.white, 0.12);
  const hoverWash = alpha(light ? googlePalette.black : googlePalette.white, light ? 0.04 : 0.06);
  const motion = 'all 160ms cubic-bezier(0.2, 0, 0, 1)';
  // Visible only for keyboard navigation — never on click.
  const focusRing = {
    '&.Mui-focusVisible, &:focus-visible': {
      // FR-011: the contrast-checked focus token (>= 3:1 on every surface).
      outline: `2px solid ${focusColor ?? alpha(ink, light ? 0.55 : 0.7)}`,
      outlineOffset: 2,
    },
  };

  return {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarColor: `${alpha(googlePalette.grey, 0.3)} transparent`,
          '&::-webkit-scrollbar': { width: 8, height: 8 },
          '&::-webkit-scrollbar-thumb': { backgroundColor: alpha(googlePalette.grey, 0.3), borderRadius: 4 },
          '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        // UX_SPEC §4: 48dp minimum touch target on the primary action element
        // (Tecno/Itel-class hardware has imprecise touch layers). (audit F-061)
        root: { borderRadius: 8, textTransform: 'none', fontWeight: 600, minHeight: 48, boxShadow: 'none', transition: motion, '&:hover': { boxShadow: 'none' }, '&:active': { transform: 'translateY(0.5px)' }, ...focusRing },
        sizeLarge: { minHeight: 48, fontSize: '0.9375rem' },
        sizeSmall: { minHeight: 32 },
        contained: { backgroundColor: ink, color: light ? googlePalette.white : googlePalette.black, '&:hover': { backgroundColor: light ? '#1f1f1f' : '#FFFFFF', boxShadow: 'none' } },
        outlined: { borderWidth: 1, borderColor: alpha(ink, 0.28), color: ink, '&:hover': { borderWidth: 1, borderColor: ink, backgroundColor: hoverWash } },
        text: { color: ink, '&:hover': { backgroundColor: hoverWash } },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { borderRadius: '50%', transition: motion, '&:hover': { backgroundColor: hoverWash }, ...focusRing } },
    },
    MuiCard: {
      styleOverrides: { root: { borderRadius: 12, boxShadow: 'none', border: `1px solid ${hairline}`, backgroundColor: light ? googlePalette.white : '#1A1A1A', transition: motion } },
    },
    MuiCardActionArea: {
      styleOverrides: {
        root: { transition: motion, '&:hover': { backgroundColor: 'transparent', borderColor: alpha(ink, 0.24), boxShadow: light ? '0 2px 4px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.06)' : '0 2px 8px rgba(0,0,0,0.4)' }, ...focusRing },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        rounded: { borderRadius: 12 },
        root: { backgroundImage: 'none' },
        elevation0: { boxShadow: 'none', border: `1px solid ${hairline}` },
        elevation1: { boxShadow: '0 1px 2px rgba(0,0,0,0.04), 0 1px 3px rgba(0,0,0,0.06)', border: `1px solid ${hairline}` },
        elevation2: { boxShadow: '0 2px 4px rgba(0,0,0,0.04), 0 4px 10px rgba(0,0,0,0.06)', border: `1px solid ${hairline}` },
        elevation3: { boxShadow: '0 4px 8px rgba(0,0,0,0.05), 0 10px 20px rgba(0,0,0,0.08)', border: `1px solid ${hairline}` },
      },
    },
    MuiTextField: {
      defaultProps: { variant: 'outlined', size: 'small' },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8, transition: 'border-color 160ms, box-shadow 160ms',
            '& .MuiOutlinedInput-notchedOutline': { borderColor: hairline },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: alpha(ink, 0.32) },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2, borderColor: ink },
          },
        },
      },
    },
    MuiSelect: { defaultProps: { variant: 'outlined', size: 'small' } },
    MuiChip: { styleOverrides: { root: { borderRadius: 8, fontWeight: 500, transition: motion } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
    MuiDrawer: {
      styleOverrides: { paper: { borderRight: 'none', boxShadow: light ? '0 0 0 1px rgba(0,0,0,0.05)' : '0 0 0 1px rgba(255,255,255,0.05)' } },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { boxShadow: 'none', borderBottom: `1px solid ${hairline}` } },
    },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minHeight: 48, transition: motion, ...focusRing } } },
    MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: '3px 3px 0 0' } } },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: hairline },
        head: { fontWeight: 600, color: light ? googlePalette.grey : '#9AA0A6', backgroundColor: light ? googlePalette.lightGrey : alpha(googlePalette.white, 0.04) },
      },
    },
    MuiTableRow: {
      styleOverrides: { root: { transition: 'background-color 120ms', '&:hover': { backgroundColor: hoverWash }, '&:last-child td': { borderBottom: 0 } } },
    },
    MuiTooltip: {
      styleOverrides: { tooltip: { borderRadius: 6, fontSize: '0.75rem', fontWeight: 500, padding: '6px 10px', backgroundColor: alpha('#0A0A0A', 0.92) } },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 8 },
        standardSuccess: { backgroundColor: alpha(googlePalette.mediumGreen, 0.12), color: light ? googlePalette.deepGreen : googlePalette.lightGreen },
        standardError: { backgroundColor: alpha(googlePalette.mediumRed, 0.12), color: light ? googlePalette.red : googlePalette.lightRed },
        standardWarning: { backgroundColor: alpha(googlePalette.yellow, 0.12), color: light ? googlePalette.orange : googlePalette.lightYellow },
        standardInfo: { backgroundColor: alpha(googlePalette.grey, 0.12), color: light ? '#374151' : '#E8EAED' },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 4, height: 4, backgroundColor: light ? '#E5E7EB' : alpha(googlePalette.white, 0.12) },
        bar: { backgroundColor: ink, borderRadius: 4 },
      },
    },
    MuiCheckbox: { styleOverrides: { root: { color: ink, '&.Mui-checked': { color: ink }, ...focusRing } } },
    MuiRadio: { styleOverrides: { root: { color: ink, '&.Mui-checked': { color: ink }, ...focusRing } } },
    MuiSkeleton: { styleOverrides: { root: { borderRadius: 6 } } },
    MuiAvatar: { styleOverrides: { root: { fontSize: '1rem', fontWeight: 600 } } },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8, margin: '2px 8px', paddingLeft: 16, paddingRight: 16, transition: motion,
          '&.Mui-selected': { backgroundColor: alpha(ink, 0.08), fontWeight: 600, '&:hover': { backgroundColor: alpha(ink, 0.12) } },
          ...focusRing,
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { borderRadius: 12, boxShadow: light ? '0 1px 2px rgba(60,64,67,0.18), 0 4px 14px rgba(60,64,67,0.16)' : '0 1px 2px rgba(0,0,0,0.3), 0 4px 14px rgba(0,0,0,0.4)' },
      },
    },
    MuiMenuItem: { styleOverrides: { root: { borderRadius: 6, margin: '2px 8px', paddingLeft: 12, paddingRight: 12, transition: 'background-color 120ms' } } },
  };
};
