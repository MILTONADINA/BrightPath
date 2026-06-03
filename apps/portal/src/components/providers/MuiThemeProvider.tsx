/**
 * MUI Theme Provider
 * Wraps the app with Material UI's ThemeProvider and CssBaseline
 * Integrates with existing theme context for light/dark mode
 */

import * as React from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { SnackbarProvider } from 'notistack';
import { createAppTheme, TenantBranding } from '@/theme/muiTheme';
import { useTheme } from '@/components/theme-provider';
import { ToastInitializer } from '@/components/ui/sonner';

interface MuiThemeProviderProps {
  children: React.ReactNode;
  tenantBranding?: TenantBranding;
}

/**
 * MuiThemeProvider
 * 
 * Provides MUI theme to the entire app with:
 * - Automatic light/dark mode switching based on existing theme context
 * - Tenant branding support
 * - Notistack for toast notifications
 * - CssBaseline for consistent baseline styles
 */
export const MuiThemeProvider: React.FC<MuiThemeProviderProps> = ({ 
  children,
  tenantBranding 
}) => {
  const { theme: themeMode } = useTheme();
  
  // Determine actual mode (handle 'system' preference)
  const resolvedMode = React.useMemo(() => {
    if (themeMode === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return themeMode as 'light' | 'dark';
  }, [themeMode]);

  // Create theme with resolved mode and tenant branding
  const muiTheme = React.useMemo(
    () => createAppTheme(resolvedMode, tenantBranding),
    [resolvedMode, tenantBranding]
  );

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <SnackbarProvider 
        maxSnack={3}
        autoHideDuration={4000}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        preventDuplicate
      >
        <ToastInitializer />
        {children}
      </SnackbarProvider>
    </ThemeProvider>
  );
};

export default MuiThemeProvider;
