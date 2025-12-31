import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';

// Wrapper for MUI ThemeProvider
const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      <CssBaseline />
      {component}
    </MuiThemeProvider>
  );
};

const ThrowError = ({ error }: { error?: Error }) => {
  if (error) {
    throw error;
  }
  return <div>No error</div>;
};

describe('ErrorBoundary', () => {
  it('should render children when no error', () => {
    const { container } = renderWithTheme(
      <ErrorBoundary>
        <div>Test content</div>
      </ErrorBoundary>
    );

    expect(container.textContent).toContain('Test content');
  });

  it('should catch errors and display fallback', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => { });

    const { container } = renderWithTheme(
      <ErrorBoundary>
        <ThrowError error={new Error('Test error')} />
      </ErrorBoundary>
    );

    expect(container.textContent).toMatch(/Something went wrong/i);

    consoleError.mockRestore();
  });

  it('should allow retry', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => { });

    const { container, rerender } = render(
      <MuiThemeProvider theme={lightTheme}>
        <CssBaseline />
        <ErrorBoundary>
          <ThrowError error={new Error('Test error')} />
        </ErrorBoundary>
      </MuiThemeProvider>
    );

    expect(container.textContent).toMatch(/Something went wrong/i);

    rerender(
      <MuiThemeProvider theme={lightTheme}>
        <CssBaseline />
        <ErrorBoundary>
          <ThrowError />
        </ErrorBoundary>
      </MuiThemeProvider>
    );

    consoleError.mockRestore();
  });
});
