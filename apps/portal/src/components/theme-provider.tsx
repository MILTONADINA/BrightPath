/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect } from 'react';
import { browserStore, type ThemePreferenceKey } from '@/lib/auth/durable-auth-storage';

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: string;
  storageKey?: ThemePreferenceKey;
};

type ThemeProviderState = {
  theme: 'light';
  setTheme: (theme: string) => void;
};

const ThemeProviderContext = createContext<ThemeProviderState>({
  theme: 'light',
  setTheme: () => null,
});

export function ThemeProvider({
  children,
  storageKey = 'vite-ui-theme',
  ...props
}: ThemeProviderProps) {
  useEffect(() => {
    // Force light mode — our design is white bg + black text, no dark mode
    const root = window.document.documentElement;
    root.classList.remove('dark');
    root.classList.add('light');
    // Clear any stored dark preference
    try {
      browserStore.theme(storageKey).removeItem();
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  return (
    <ThemeProviderContext.Provider {...props} value={{ theme: 'light', setTheme: () => {} }}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);
  if (context === undefined) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
};
