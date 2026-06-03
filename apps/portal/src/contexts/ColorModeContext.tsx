/**
 * ColorModeContext
 * Context for sharing color mode state across the app
 */

import { createContext, useContext, ReactNode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { useColorMode, ColorMode } from '@/hooks/useColorMode';

interface ColorModeContextValue {
  mode: ColorMode;
  resolvedMode: 'light' | 'dark';
  setMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;
  isDark: boolean;
}

const ColorModeContext = createContext<ColorModeContextValue | undefined>(undefined);

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const colorMode = useColorMode();

  return (
    <ColorModeContext.Provider value={{
      mode: colorMode.mode,
      resolvedMode: colorMode.resolvedMode,
      setMode: colorMode.setMode,
      toggleColorMode: colorMode.toggleColorMode,
      isDark: colorMode.isDark,
    }}>
      <ThemeProvider theme={colorMode.theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export function useColorModeContext() {
  const context = useContext(ColorModeContext);
  if (context === undefined) {
    throw new Error('useColorModeContext must be used within a ColorModeProvider');
  }
  return context;
}

// Optional hook that returns undefined if not in provider (for gradual adoption)
export function useColorModeSafe() {
  return useContext(ColorModeContext);
}
