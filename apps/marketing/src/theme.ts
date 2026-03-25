'use client';
import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    primary: { main: '#0066CC', dark: '#004A99' },
    secondary: { main: '#00A86B' },
    error: { main: '#DC143C' },
    warning: { main: '#FF8C00' },
    info: { main: '#4169E1' },
    background: { default: '#FFFFFF', paper: '#FFFFFF' },
    text: { primary: '#1A1A1A', secondary: '#6B7280' },
  },
  typography: {
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
  },
});
