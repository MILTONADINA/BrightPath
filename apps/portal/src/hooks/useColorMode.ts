/**
 * useColorMode Hook
 * Manages light/dark mode with localStorage persistence
 * Integrates with MUI's theming system
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { lightTheme, darkTheme } from '@/theme/muiTheme';

type ColorMode = 'light' | 'dark' | 'system';

export type { ColorMode };

const STORAGE_KEY = 'brightpath-color-mode';

function getSystemPreference(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredMode(): ColorMode {
  if (typeof window === 'undefined') return 'system';
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark' || stored === 'system') {
    return stored;
  }
  return 'system';
}

export function useColorMode() {
  const [mode, setModeState] = useState<ColorMode>(getStoredMode);
  const [systemPreference, setSystemPreference] = useState<'light' | 'dark'>(getSystemPreference);

  // Listen to system preference changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemPreference(e.matches ? 'dark' : 'light');
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Persist to localStorage
  const setMode = useCallback((newMode: ColorMode) => {
    setModeState(newMode);
    localStorage.setItem(STORAGE_KEY, newMode);
  }, []);

  // Toggle between light and dark (skips system)
  const toggleColorMode = useCallback(() => {
    const currentResolved = mode === 'system' ? systemPreference : mode;
    const newMode = currentResolved === 'light' ? 'dark' : 'light';
    setMode(newMode);
  }, [mode, systemPreference, setMode]);

  // The actual resolved mode (light or dark)
  const resolvedMode: 'light' | 'dark' = mode === 'system' ? systemPreference : mode;

  // Apply to document for CSS compatibility
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedMode);
    root.setAttribute('data-theme', resolvedMode);
  }, [resolvedMode]);

  // Get the appropriate MUI theme
  const theme = useMemo(() => {
    return resolvedMode === 'dark' ? darkTheme : lightTheme;
  }, [resolvedMode]);

  return {
    mode,              // The stored preference ('light', 'dark', or 'system')
    resolvedMode,      // The actual mode being used ('light' or 'dark')
    setMode,           // Set explicit mode
    toggleColorMode,   // Toggle between light/dark
    isDark: resolvedMode === 'dark',
    theme,             // MUI theme object
  };
}
