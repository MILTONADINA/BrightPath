import { afterEach, describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, useTheme } from '@/components/theme-provider';

function ThemeProbe() {
  const { theme } = useTheme();
  return <span>theme:{theme}</span>;
}

describe('ThemeProvider', () => {
  afterEach(() => {
    document.documentElement.classList.remove('light', 'dark');
    localStorage.clear();
  });

  it('forces light mode on <html>, removes dark, and clears the stored theme preference', () => {
    document.documentElement.classList.add('dark');
    localStorage.setItem('vite-ui-theme', 'dark');
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    expect(document.documentElement).toHaveClass('light');
    expect(document.documentElement).not.toHaveClass('dark');
    expect(localStorage.getItem('vite-ui-theme')).toBeNull();
    expect(screen.getByText('theme:light')).toBeInTheDocument();
  });

  it('clears the preference under a custom approved storage key', () => {
    localStorage.setItem('school-hub-theme', 'dark');
    render(<ThemeProvider storageKey="school-hub-theme"><span>child</span></ThemeProvider>);
    expect(localStorage.getItem('school-hub-theme')).toBeNull();
    expect(screen.getByText('child')).toBeInTheDocument();
  });
});
