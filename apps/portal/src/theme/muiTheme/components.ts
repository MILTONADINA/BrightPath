/**
 * Component Overrides (Google-like styling)
 */

import { ThemeOptions, alpha } from '@mui/material/styles';
import { googlePalette } from './palette';

export const getComponentOverrides = (mode: 'light' | 'dark'): ThemeOptions['components'] => ({
  MuiCssBaseline: {
    styleOverrides: {
      body: {
        scrollbarColor: mode === 'dark'
          ? `${alpha(googlePalette.grey, 0.3)} transparent`
          : `${alpha(googlePalette.grey, 0.3)} transparent`,
        '&::-webkit-scrollbar': { width: 8, height: 8 },
        '&::-webkit-scrollbar-thumb': { backgroundColor: alpha(googlePalette.grey, 0.3), borderRadius: 4 },
        '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
      },
    },
  },
  MuiButton: {
    styleOverrides: {
      root: { borderRadius: 8, textTransform: 'none', fontWeight: 600, boxShadow: 'none', '&:hover': { boxShadow: 'none' } },
      contained: { backgroundColor: googlePalette.black, color: googlePalette.white, '&:hover': { backgroundColor: '#1a1a1a', boxShadow: 'none' } },
      outlined: { borderWidth: 1, borderColor: googlePalette.black, color: googlePalette.black, '&:hover': { borderWidth: 1, borderColor: googlePalette.black, backgroundColor: alpha(googlePalette.black, 0.04) } },
      text: { color: googlePalette.black, '&:hover': { backgroundColor: alpha(googlePalette.black, 0.04) } },
    },
    defaultProps: { disableElevation: true },
  },
  MuiIconButton: {
    styleOverrides: {
      root: {
        borderRadius: '50%',
        '&:hover': { backgroundColor: mode === 'dark' ? alpha(googlePalette.white, 0.08) : alpha(googlePalette.black, 0.04) },
      },
    },
  },
  MuiCard: {
    styleOverrides: {
      root: { borderRadius: 8, boxShadow: 'none', border: '1px solid rgba(0,0,0,0.08)', backgroundColor: googlePalette.white },
    },
  },
  MuiPaper: {
    defaultProps: { elevation: 0 },
    styleOverrides: {
      rounded: { borderRadius: 8 },
      root: { backgroundImage: 'none' },
      elevation0: { boxShadow: 'none', border: '1px solid rgba(0,0,0,0.08)' },
      elevation1: { boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)', border: '1px solid rgba(0,0,0,0.08)' },
      elevation2: { boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)', border: '1px solid rgba(0,0,0,0.08)' },
      elevation3: { boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)', border: '1px solid rgba(0,0,0,0.08)' },
    },
  },
  MuiTextField: {
    styleOverrides: {
      root: {
        '& .MuiOutlinedInput-root': {
          borderRadius: 8, backgroundColor: '#FFFFFF',
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.3)' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2 },
        },
      },
    },
    defaultProps: { variant: 'outlined', size: 'small' },
  },
  MuiSelect: { defaultProps: { variant: 'outlined', size: 'small' } },
  MuiChip: { styleOverrides: { root: { borderRadius: 8, fontWeight: 500 } } },
  MuiDialog: { styleOverrides: { paper: { borderRadius: 8 } } },
  MuiDrawer: {
    styleOverrides: {
      paper: { borderRight: 'none', boxShadow: mode === 'dark' ? '0 0 0 1px rgba(255,255,255,0.05)' : '0 0 0 1px rgba(0,0,0,0.05)' },
    },
  },
  MuiAppBar: {
    styleOverrides: {
      root: { boxShadow: 'none', borderBottom: `1px solid ${mode === 'dark' ? alpha(googlePalette.white, 0.12) : alpha(googlePalette.black, 0.12)}` },
    },
    defaultProps: { elevation: 0 },
  },
  MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minHeight: 48 } } },
  MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: '3px 3px 0 0' } } },
  MuiTableCell: {
    styleOverrides: {
      root: { borderColor: mode === 'dark' ? alpha(googlePalette.white, 0.12) : alpha(googlePalette.black, 0.12) },
      head: { fontWeight: 500, backgroundColor: mode === 'dark' ? alpha(googlePalette.white, 0.05) : googlePalette.lightGrey },
    },
  },
  MuiTooltip: { styleOverrides: { tooltip: { borderRadius: 4, fontSize: '0.75rem', fontWeight: 500 } } },
  MuiAlert: {
    styleOverrides: {
      root: { borderRadius: 4 },
      standardSuccess: { backgroundColor: alpha(googlePalette.mediumGreen, 0.12), color: mode === 'dark' ? googlePalette.lightGreen : googlePalette.deepGreen },
      standardError: { backgroundColor: alpha(googlePalette.mediumRed, 0.12), color: mode === 'dark' ? googlePalette.lightRed : googlePalette.red },
      standardWarning: { backgroundColor: alpha(googlePalette.yellow, 0.12), color: mode === 'dark' ? googlePalette.lightYellow : googlePalette.orange },
      standardInfo: { backgroundColor: alpha(googlePalette.grey, 0.12), color: mode === 'dark' ? '#E8EAED' : '#374151' },
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      root: { borderRadius: 4, height: 4, backgroundColor: mode === 'light' ? '#E5E7EB' : alpha(googlePalette.white, 0.12) },
      bar: { backgroundColor: mode === 'light' ? '#0A0A0A' : '#E8EAED' },
    },
  },
  MuiCheckbox: {
    styleOverrides: {
      root: { color: mode === 'light' ? '#0A0A0A' : '#E8EAED', '&.Mui-checked': { color: mode === 'light' ? '#0A0A0A' : '#E8EAED' } },
    },
  },
  MuiRadio: {
    styleOverrides: {
      root: { color: mode === 'light' ? '#0A0A0A' : '#E8EAED', '&.Mui-checked': { color: mode === 'light' ? '#0A0A0A' : '#E8EAED' } },
    },
  },
  MuiSkeleton: { styleOverrides: { root: { borderRadius: 4 } } },
  MuiAvatar: { styleOverrides: { root: { fontSize: '1rem', fontWeight: 500 } } },
  MuiListItemButton: {
    styleOverrides: {
      root: {
        borderRadius: 8, margin: '2px 8px', paddingLeft: 16, paddingRight: 16,
        '&.Mui-selected': { backgroundColor: alpha(googlePalette.black, 0.08), '&:hover': { backgroundColor: alpha(googlePalette.black, 0.12) } },
      },
    },
  },
  MuiMenu: {
    styleOverrides: {
      paper: {
        borderRadius: 8,
        boxShadow: mode === 'dark'
          ? '0 1px 2px 0 rgba(0,0,0,0.3), 0 2px 6px 2px rgba(0,0,0,0.15)'
          : '0 1px 2px 0 rgba(60,64,67,0.3), 0 2px 6px 2px rgba(60,64,67,0.15)',
      },
    },
  },
  MuiMenuItem: { styleOverrides: { root: { borderRadius: 4, margin: '2px 8px', paddingLeft: 12, paddingRight: 12 } } },
});
