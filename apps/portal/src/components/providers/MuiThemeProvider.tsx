/**
 * MUI Theme Provider
 * Wraps the app with Material UI's ThemeProvider and CssBaseline
 * Integrates with existing theme context for light/dark mode
 */

import * as React from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { SnackbarProvider } from 'notistack';
import { createAppTheme, TenantBranding, AppThemeVariant } from '@/theme/muiTheme';
import { useTheme } from '@/components/theme-provider';
import { ToastInitializer } from '@/components/ui/sonner';

const HIGH_CONTRAST_CLASS = 'high-contrast';
const PREFERS_CONTRAST_QUERY = '(prefers-contrast: more)';

const readHighContrast = (): boolean =>
  document.documentElement.classList.contains(HIGH_CONTRAST_CLASS) ||
  (typeof window.matchMedia === 'function' && window.matchMedia(PREFERS_CONTRAST_QUERY).matches);

/**
 * FR-011: high contrast is on when the accessibility toggle sets the
 * `high-contrast` class on <html> or the OS asks for more contrast.
 */
const useHighContrastPreference = (): boolean => {
  const [enabled, setEnabled] = React.useState(readHighContrast);
  React.useEffect(() => {
    const update = () => setEnabled(readHighContrast());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    const media = typeof window.matchMedia === 'function' ? window.matchMedia(PREFERS_CONTRAST_QUERY) : null;
    media?.addEventListener?.('change', update);
    return () => {
      observer.disconnect();
      media?.removeEventListener?.('change', update);
    };
  }, []);
  return enabled;
};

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
  const highContrast = useHighContrastPreference();

  // Determine actual variant (high contrast wins, then 'system' preference)
  const resolvedMode = React.useMemo<AppThemeVariant>(() => {
    if (highContrast) return 'high_contrast';
    if (themeMode === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return themeMode as 'light' | 'dark';
  }, [themeMode, highContrast]);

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
