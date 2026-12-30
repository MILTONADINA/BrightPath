import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { useTheme as useMuiTheme } from '@mui/material';

const h = vi.hoisted(() => ({ mode: 'light' as 'light' | 'dark' }));

vi.mock('@/components/theme-provider', () => ({ useTheme: () => ({ theme: h.mode }) }));

import MuiThemeProvider from '@/components/providers/MuiThemeProvider';
import { createAppTheme } from '@/theme/muiTheme';

function Probe() {
  const theme = useMuiTheme();
  return <span data-testid="probe">{`${theme.palette.mode}|${theme.palette.primary.main}|${theme.palette.background.default}`}</span>;
}

const expected = (variant: 'light' | 'dark' | 'high_contrast') => {
  const t = createAppTheme(variant);
  return `${t.palette.mode}|${t.palette.primary.main}|${t.palette.background.default}`;
};

describe('MuiThemeProvider', () => {
  afterEach(() => {
    document.documentElement.classList.remove('high-contrast');
    h.mode = 'light';
  });

  it('renders children under the light app theme when the app theme is light', () => {
    render(<MuiThemeProvider><Probe /></MuiThemeProvider>);
    expect(screen.getByTestId('probe')).toHaveTextContent(expected('light'));
  });

  it('switches children to the dark app theme when the app theme is dark', () => {
    h.mode = 'dark';
    render(<MuiThemeProvider><Probe /></MuiThemeProvider>);
    expect(screen.getByTestId('probe').textContent).toBe(expected('dark'));
    expect(expected('dark')).not.toBe(expected('light'));
  });

  it('switches to the high-contrast theme when the high-contrast class is added to <html>', async () => {
    render(<MuiThemeProvider><Probe /></MuiThemeProvider>);
    expect(screen.getByTestId('probe').textContent).toBe(expected('light'));
    await act(async () => {
      document.documentElement.classList.add('high-contrast');
      await Promise.resolve();
    });
    expect(screen.getByTestId('probe').textContent).toBe(expected('high_contrast'));
    expect(expected('high_contrast')).not.toBe(expected('light'));
  });
});
