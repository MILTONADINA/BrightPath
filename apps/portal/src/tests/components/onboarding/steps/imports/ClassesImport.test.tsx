/**
 * Tests for ClassesImport component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── Hook mock ─────────────────────────────────────────────────────────────────
const mockDownloadTemplate = vi.fn();
const mockHandleFileUpload = vi.fn();
const mockHandleImport = vi.fn();
const mockFileInputRef = { current: { click: vi.fn() } };

const defaultHookReturn = {
  isValidating: false,
  isImporting: false,
  parsedData: [],
  validationErrors: [],
  importResult: null,
  progress: 0,
  fileInputRef: mockFileInputRef,
  downloadTemplate: mockDownloadTemplate,
  handleFileUpload: mockHandleFileUpload,
  handleImport: mockHandleImport,
};

vi.mock('@/components/onboarding/steps/imports/hooks/useClassesImport', () => ({
  useClassesImport: () => defaultHookReturn,
}));

// ── Child component mocks ─────────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/imports/ClassesValidationErrors', () => ({
  ClassesValidationErrors: ({ validationErrors }: { validationErrors: unknown[] }) =>
    validationErrors.length > 0
      ? React.createElement('div', { 'data-testid': 'validation-errors' }, `${validationErrors.length} errors`)
      : null,
}));

vi.mock('@/components/onboarding/steps/imports/ClassesPreviewTable', () => ({
  ClassesPreviewTable: ({ parsedData }: { parsedData: unknown[] }) =>
    React.createElement('div', { 'data-testid': 'preview-table' }, `${parsedData.length} rows`),
}));

vi.mock('@/components/onboarding/steps/imports/ClassesImportProgress', () => ({
  ClassesImportProgress: ({ onImport, hasValidationErrors, parsedDataLength }: {
    onImport: () => void; hasValidationErrors: boolean; parsedDataLength: number;
  }) =>
    React.createElement('div', { 'data-testid': 'import-progress' },
      !hasValidationErrors && parsedDataLength > 0
        ? React.createElement('button', { onClick: onImport, 'data-testid': 'import-btn' }, 'Import Classes')
        : null,
    ),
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
  Button: ({ children, onClick, disabled, variant }: {
    children: React.ReactNode; onClick?: () => void; disabled?: boolean; variant?: string;
  }) =>
    React.createElement('button', { onClick, disabled, 'data-variant': variant }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => React.createElement('div', { role: 'status' }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

import { ClassesImport } from '@/components/onboarding/steps/imports/ClassesImport';

describe('ClassesImport', () => {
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

  const renderComponent = (hookOverrides = {}) => {
    // Update the mock inline via module-level override doesn't work directly,
    // but we can pass the correlationId and check the hook was called.
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(ClassesImport, {
              onComplete: mockOnComplete,
              correlationId: 'test-corr-id',
            }),
          ),
        ),
      ),
    );
  };

  it('renders Import Class Sections title', () => {
    renderComponent();
    expect(screen.getByText('Import Class Sections')).toBeTruthy();
  });

  it('renders card description', () => {
    renderComponent();
    expect(screen.getByText(/Upload CSV or Excel file with class sections/)).toBeTruthy();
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

  it('calls downloadTemplate with "csv" when CSV button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download CSV Template'));
    expect(mockDownloadTemplate).toHaveBeenCalledWith('csv');
  });

  it('calls downloadTemplate with "xlsx" when Excel button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Excel Template'));
    expect(mockDownloadTemplate).toHaveBeenCalledWith('xlsx');
  });

  it('Upload File button is clickable without throwing', () => {
    // The Upload File button triggers fileInputRef.current?.click() — the ref
    // is owned by the hook which we mock, so we just verify it renders + is clickable.
    renderComponent();
    const btn = screen.getByText('Upload File');
    expect(() => fireEvent.click(btn)).not.toThrow();
  });

  it('renders preview table component', () => {
    renderComponent();
    expect(screen.getByTestId('preview-table')).toBeTruthy();
  });

  it('renders import progress component', () => {
    renderComponent();
    expect(screen.getByTestId('import-progress')).toBeTruthy();
  });

  it('does not show validating alert when isValidating=false', () => {
    renderComponent();
    expect(screen.queryByText('Validating file...')).toBeNull();
  });

  it('Upload File button is not disabled when not validating or importing', () => {
    renderComponent();
    const uploadBtn = screen.getByText('Upload File');
    expect(uploadBtn.hasAttribute('disabled')).toBe(false);
  });

  it('renders hidden file input with correct accept types', () => {
    renderComponent();
    const fileInput = screen.getByLabelText('Upload classes file') as HTMLInputElement;
    expect(fileInput.accept).toBe('.csv,.xlsx,.xls');
  });
});
