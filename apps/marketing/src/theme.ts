'use client';
import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    primary: { main: '#0A0A0A', dark: '#000000', light: '#333333' },
    secondary: { main: '#0A0A0A', dark: '#000000', light: '#333333' },
    error: { main: '#DC143C' },
    warning: { main: '#FF8C00' },
    info: { main: '#4169E1' },
    background: { default: '#FFFFFF', paper: '#FFFFFF' },
    text: { primary: '#1A1A1A', secondary: '#6B7280' },
  },
  typography: {
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    h1: { fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 },
    h2: { fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.15 },
    h3: { fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.2 },
    h4: { fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.2 },
    h5: { fontWeight: 700, lineHeight: 1.2 },
    h6: { fontWeight: 600, lineHeight: 1.3 },
    body1: { lineHeight: 1.7 },
    body2: { lineHeight: 1.6 },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none' as const,
          borderRadius: 8,
          fontWeight: 600,
        },
      },
    },
  },
});
