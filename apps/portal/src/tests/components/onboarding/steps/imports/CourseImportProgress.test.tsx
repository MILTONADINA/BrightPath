/**
 * Tests for CourseImportProgress component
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

import { CourseImportProgress } from '@/components/onboarding/steps/imports/CourseImportProgress';
import type { ImportResult } from '@/components/onboarding/steps/imports/CourseImportProgress';

describe('CourseImportProgress', () => {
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
            React.createElement(CourseImportProgress, {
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

  it('renders nothing visible when idle with empty data', () => {
    const { container } = renderComponent();
    expect(container.textContent).toBe('');
  });

  it('shows progress bar when isImporting=true', () => {
    renderComponent({ isImporting: true, progress: 40 });
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('shows percentage text during import', () => {
    renderComponent({ isImporting: true, progress: 60 });
    expect(screen.getByText('Importing... 60%')).toBeTruthy();
  });

  it('renders Import N Courses button when data present and no errors/result', () => {
    renderComponent({ parsedDataLength: 7, hasValidationErrors: false, importResult: null });
    expect(screen.getByTestId('import-btn')).toBeTruthy();
    expect(screen.getByText('Import 7 Courses')).toBeTruthy();
  });

  it('hides Import button when hasValidationErrors=true', () => {
    renderComponent({ parsedDataLength: 7, hasValidationErrors: true, importResult: null });
    expect(screen.queryByTestId('import-btn')).toBeNull();
  });

  it('hides Import button when importResult is set', () => {
    const importResult: ImportResult = { total: 5, successful: 5, failed: 0, errors: [] };
    renderComponent({ parsedDataLength: 5, hasValidationErrors: false, importResult });
    expect(screen.queryByTestId('import-btn')).toBeNull();
  });

  it('calls onImport when Import button is clicked', () => {
    renderComponent({ parsedDataLength: 4, hasValidationErrors: false, importResult: null });
    fireEvent.click(screen.getByTestId('import-btn'));
    expect(mockOnImport).toHaveBeenCalledOnce();
  });

  it('disables Import button when isImporting=true', () => {
    renderComponent({ parsedDataLength: 4, isImporting: true, importResult: null });
    const btn = screen.getByTestId('import-btn');
    expect(btn.hasAttribute('disabled')).toBe(true);
  });

  it('shows success alert when importResult has 0 failures', () => {
    const importResult: ImportResult = { total: 5, successful: 5, failed: 0, errors: [] };
    renderComponent({ importResult });
    expect(screen.getByText(/Import complete: 5 successful, 0 failed/)).toBeTruthy();
  });

  it('shows failure count in import result', () => {
    const importResult: ImportResult = { total: 5, successful: 3, failed: 2, errors: [] };
    renderComponent({ importResult });
    expect(screen.getByText(/Import complete: 3 successful, 2 failed/)).toBeTruthy();
  });

  it('shows error details in import result', () => {
    const importResult: ImportResult = {
      total: 3,
      successful: 2,
      failed: 1,
      errors: [{ row: 4, field: 'code', message: 'Duplicate code', value: 'MATH101' }],
    };
    renderComponent({ importResult });
    expect(screen.getByText(/Row 4: Duplicate code/)).toBeTruthy();
  });

  it('shows overflow message when more than 3 errors', () => {
    const importResult: ImportResult = {
      total: 10,
      successful: 5,
      failed: 5,
      errors: Array.from({ length: 5 }, (_, i) => ({
        row: i + 2,
        field: 'code',
        message: `Error ${i + 1}`,
      })),
    };
    renderComponent({ importResult });
    expect(screen.getByText(/and 2 more errors/)).toBeTruthy();
  });
});
