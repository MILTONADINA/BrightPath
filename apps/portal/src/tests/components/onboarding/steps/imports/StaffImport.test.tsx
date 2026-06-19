/**
 * Tests for StaffImport component.
 *
 * Bulk staff import is GUARDED (Coming soon) because the `/imports/staff/*`
 * controller it depends on does not exist on the backend. The component now
 * renders an informational guard instead of dead controls that would 404.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: { children: React.ReactNode; variant?: string }) =>
    React.createElement('div', { role: 'status', 'data-variant': variant }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', {}, children),
}));

import { StaffImport } from '@/components/onboarding/steps/imports/StaffImport';

describe('StaffImport (guarded — Coming soon)', () => {
  let queryClient: QueryClient;
  const mockOnComplete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = () =>
    render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(StaffImport, {
              onComplete: mockOnComplete,
              correlationId: 'test-corr-id',
            }),
          ),
        ),
      ),
    );

  it('renders Import Staff title', () => {
    renderComponent();
    expect(screen.getByText('Import Staff')).toBeTruthy();
  });

  it('renders the coming-soon description', () => {
    renderComponent();
    expect(screen.getByText(/coming soon/i)).toBeTruthy();
  });

  it('directs the user to the Add Staff dialog as the supported path', () => {
    renderComponent();
    expect(screen.getByText(/Add Staff/)).toBeTruthy();
  });

  it('does not render any dead import controls (no 404 buttons)', () => {
    renderComponent();
    expect(screen.queryByText('Download CSV Template')).toBeNull();
    expect(screen.queryByText('Upload File')).toBeNull();
    expect(screen.queryByText('Download Roles List')).toBeNull();
  });
});
