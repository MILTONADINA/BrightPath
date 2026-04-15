/**
 * Tests for CourseUnitsImport component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── Lib mocks ─────────────────────────────────────────────────────────────────
vi.mock('@/lib/api/settings', () => ({
  importCourseUnits: vi.fn().mockResolvedValue({ successful: 3, failed: 0, errors: [] }),
}));

vi.mock('@/lib/analytics', () => ({
  Analytics: {
    trackImportValidationStarted: vi.fn().mockResolvedValue(undefined),
    trackImportValidationSucceeded: vi.fn().mockResolvedValue(undefined),
    trackImportValidationFailed: vi.fn().mockResolvedValue(undefined),
    trackImportCommitted: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/excel-utils', () => ({
  exportAOAToExcel: vi.fn().mockResolvedValue(undefined),
  readExcelFile: vi.fn().mockResolvedValue({ data: [] }),
}));

vi.mock('@/lib/utils/download', () => ({
  downloadBlob: vi.fn(),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

// ── Child component mocks ─────────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/imports/CourseUnitsPreviewTable', () => ({
  ValidationErrorsTable: ({ validationErrors }: { validationErrors: unknown[] }) =>
    validationErrors.length > 0
      ? React.createElement('div', { 'data-testid': 'validation-errors-table' }, `${validationErrors.length} errors`)
      : null,
  PreviewTable: ({ parsedData }: { parsedData: unknown[] }) =>
    React.createElement('div', { 'data-testid': 'preview-table' }, `${parsedData.length} rows`),
}));

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: {
    children: React.ReactNode; onClick?: () => void; disabled?: boolean;
  }) => React.createElement('button', { onClick, disabled }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => React.createElement('div', { role: 'status' }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value: number }) =>
    React.createElement('div', { 'data-testid': 'progress', 'data-value': value }),
}));

import { CourseUnitsImport } from '@/components/onboarding/steps/imports/CourseUnitsImport';

describe('CourseUnitsImport', () => {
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
            React.createElement(CourseUnitsImport, {
              onComplete: mockOnComplete,
              correlationId: 'test-corr-id',
            }),
          ),
        ),
      ),
    );

  it('renders Import Course Units title', () => {
    renderComponent();
    expect(screen.getByText('Import Course Units')).toBeTruthy();
  });

  it('renders card description', () => {
    renderComponent();
    expect(screen.getByText(/Upload CSV or Excel file with course units/)).toBeTruthy();
  });

  it('renders Download CSV Template button', () => {
    renderComponent();
    expect(screen.getByText('Download CSV Template')).toBeTruthy();
  });

  it('renders Download Excel Template button', () => {
    renderComponent();
    expect(screen.getByText('Download Excel Template')).toBeTruthy();
  });

  it('renders Upload File button', () => {
    renderComponent();
    expect(screen.getByText('Upload File')).toBeTruthy();
  });

  it('does not show validating alert initially', () => {
    renderComponent();
    expect(screen.queryByText('Validating file...')).toBeNull();
  });

  it('does not show progress bar initially', () => {
    renderComponent();
    expect(screen.queryByTestId('progress')).toBeNull();
  });

  it('does not show preview table initially', () => {
    renderComponent();
    expect(screen.queryByTestId('preview-table')).toBeNull();
  });

  it('does not show validation errors table initially', () => {
    renderComponent();
    expect(screen.queryByTestId('validation-errors-table')).toBeNull();
  });

  it('renders hidden file input for upload', () => {
    renderComponent();
    const fileInput = screen.getByLabelText('Upload course units file') as HTMLInputElement;
    expect(fileInput.accept).toBe('.csv,.xlsx,.xls');
  });

  it('Upload File button is not disabled initially', () => {
    renderComponent();
    const btn = screen.getByText('Upload File');
    expect(btn.hasAttribute('disabled')).toBe(false);
  });
});
