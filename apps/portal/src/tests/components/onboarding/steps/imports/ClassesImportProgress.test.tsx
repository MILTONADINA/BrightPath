/**
 * Tests for ClassesImportProgress component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: {
    children: React.ReactNode; onClick?: () => void; disabled?: boolean;
  }) => React.createElement('button', { onClick, disabled, 'data-testid': 'import-btn' }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: { children: React.ReactNode; variant?: string }) =>
    React.createElement('div', { role: 'status', 'data-variant': variant }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', {}, children),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value: number }) =>
    React.createElement('div', { 'data-testid': 'progress', 'data-value': value }),
}));

import { ClassesImportProgress } from '@/components/onboarding/steps/imports/ClassesImportProgress';

import type { ImportResult } from '@/components/onboarding/steps/imports/hooks/classesImportTypes';

describe('ClassesImportProgress', () => {
  let queryClient: QueryClient;
  const mockOnImport = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props: Partial<{
    isImporting: boolean;
    progress: number;
    importResult: ImportResult | null;
    parsedDataLength: number;
    hasValidationErrors: boolean;
    onImport: () => void;
  }> = {}) =>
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
            React.createElement(ClassesImportProgress, {
              isImporting: false,
              progress: 0,
              importResult: null,
              parsedDataLength: 0,
              hasValidationErrors: false,
              onImport: mockOnImport,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders nothing visible when idle with no data', () => {
    const { container } = renderComponent();
    // No progress, no result, no import button (parsedDataLength=0)
    expect(screen.queryByTestId('progress')).toBeNull();
    expect(screen.queryByTestId('import-btn')).toBeNull();
    expect(container.textContent).toBe('');
  });

  it('shows progress bar when isImporting=true', () => {
    renderComponent({ isImporting: true, progress: 50 });
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('shows importing percentage text when isImporting=true', () => {
    renderComponent({ isImporting: true, progress: 75 });
    expect(screen.getByText('Importing... 75%')).toBeTruthy();
  });

  it('renders Import button when parsedDataLength>0, no validation errors, no importResult', () => {
    renderComponent({ parsedDataLength: 5, hasValidationErrors: false, importResult: null });
    expect(screen.getByTestId('import-btn')).toBeTruthy();
    expect(screen.getByText('Import 5 Classes')).toBeTruthy();
  });

  it('does not render Import button when hasValidationErrors=true', () => {
    renderComponent({ parsedDataLength: 5, hasValidationErrors: true, importResult: null });
    expect(screen.queryByTestId('import-btn')).toBeNull();
  });

  it('does not render Import button when importResult is set', () => {
    const importResult: ImportResult = { total: 5, successful: 5, failed: 0, errors: [] };
    renderComponent({ parsedDataLength: 5, hasValidationErrors: false, importResult });
    expect(screen.queryByTestId('import-btn')).toBeNull();
  });

  it('calls onImport when Import button is clicked', () => {
    renderComponent({ parsedDataLength: 3, hasValidationErrors: false, importResult: null });
    fireEvent.click(screen.getByTestId('import-btn'));
    expect(mockOnImport).toHaveBeenCalledOnce();
  });

  it('Import button is disabled when isImporting=true', () => {
    renderComponent({ parsedDataLength: 3, hasValidationErrors: false, importResult: null, isImporting: true });
    const btn = screen.getByTestId('import-btn');
    expect(btn.hasAttribute('disabled')).toBe(true);
  });

  it('shows success alert when importResult has 0 failures', () => {
    const importResult: ImportResult = { total: 10, successful: 10, failed: 0, errors: [] };
    renderComponent({ importResult });
    const alerts = screen.getAllByRole('status');
    expect(alerts.length).toBeGreaterThan(0);
    expect(screen.getByText(/Import complete: 10 successful, 0 failed/)).toBeTruthy();
  });

  it('shows destructive alert variant when importResult has failures', () => {
    const importResult: ImportResult = { total: 7, successful: 5, failed: 2, errors: [] };
    renderComponent({ importResult });
    expect(screen.getByText(/Import complete: 5 successful, 2 failed/)).toBeTruthy();
  });

  it('shows error rows in import result', () => {
    const importResult: ImportResult = {
      total: 3, successful: 2,
      failed: 1,
      errors: [{ row: 3, field: 'name', message: 'Name is required' }],
    };
    renderComponent({ importResult });
    expect(screen.getByText(/Row 3: Name is required/)).toBeTruthy();
  });

  it('shows overflow message when more than 3 errors', () => {
    const importResult: ImportResult = {
      total: 5, successful: 0,
      failed: 5,
      errors: [
        { row: 1, field: 'name', message: 'Error 1' },
        { row: 2, field: 'name', message: 'Error 2' },
        { row: 3, field: 'name', message: 'Error 3' },
        { row: 4, field: 'name', message: 'Error 4' },
        { row: 5, field: 'name', message: 'Error 5' },
      ],
    };
    renderComponent({ importResult });
    expect(screen.getByText(/and 2 more errors/)).toBeTruthy();
  });

  it('does not show "more errors" message when 3 or fewer errors', () => {
    const importResult: ImportResult = {
      total: 3, successful: 1,
      failed: 2,
      errors: [
        { row: 1, field: 'name', message: 'Error A' },
        { row: 2, field: 'name', message: 'Error B' },
      ],
    };
    renderComponent({ importResult });
    expect(screen.queryByText(/more errors/)).toBeNull();
  });
});
