/**
 * Tests for StudentImport component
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
const mockDownloadReferenceData = vi.fn();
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
  downloadReferenceData: mockDownloadReferenceData,
  handleFileUpload: mockHandleFileUpload,
  handleImport: mockHandleImport,
};

vi.mock('@/components/onboarding/steps/imports/hooks/useStudentImport', () => ({
  useStudentImport: () => defaultHookReturn,
}));

// ── Child component mocks ─────────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/imports/StudentImportUpload', () => ({
  StudentImportUpload: ({ isValidating, isImporting, downloadTemplate, downloadReferenceData }: {
    isValidating: boolean; isImporting: boolean;
    downloadTemplate: (fmt: string) => void;
    downloadReferenceData: () => void;
  }) =>
    React.createElement('div', { 'data-testid': 'student-upload' },
      React.createElement('button', { onClick: () => downloadTemplate('csv') }, 'Download CSV Template'),
      React.createElement('button', { onClick: () => downloadTemplate('xlsx') }, 'Download Excel Template'),
      React.createElement('button', { onClick: downloadReferenceData }, 'Download Available Classes'),
      React.createElement('button', { disabled: isValidating || isImporting }, 'Upload File'),
    ),
}));

vi.mock('@/components/onboarding/steps/imports/StudentImportPreview', () => ({
  StudentImportPreview: ({ parsedData }: { parsedData: unknown[] }) =>
    parsedData.length > 0
      ? React.createElement('div', { 'data-testid': 'student-preview' }, `${parsedData.length} students`)
      : null,
}));

vi.mock('@/components/onboarding/steps/imports/StudentImportValidation', () => ({
  StudentImportValidation: ({ validationErrors }: { validationErrors: unknown[] }) =>
    validationErrors.length > 0
      ? React.createElement('div', { 'data-testid': 'student-validation' }, `${validationErrors.length} errors`)
      : null,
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
  Alert: ({ children, variant }: { children: React.ReactNode; variant?: string }) =>
    React.createElement('div', { role: 'status', 'data-variant': variant }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', {}, children),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value: number }) =>
    React.createElement('div', { 'data-testid': 'progress', 'data-value': value }),
}));

import { StudentImport } from '@/components/onboarding/steps/imports/StudentImport';

describe('StudentImport', () => {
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
            React.createElement(StudentImport, {
              onComplete: mockOnComplete,
              correlationId: 'test-corr-id',
            }),
          ),
        ),
      ),
    );

  it('renders Import Students title', () => {
    renderComponent();
    expect(screen.getByText('Import Students')).toBeTruthy();
  });

  it('renders card description', () => {
    renderComponent();
    expect(screen.getByText(/Upload a CSV or Excel file with student information/)).toBeTruthy();
  });

  it('renders StudentImportUpload component', () => {
    renderComponent();
    expect(screen.getByTestId('student-upload')).toBeTruthy();
  });

  it('calls downloadTemplate("csv") from upload section', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download CSV Template'));
    expect(mockDownloadTemplate).toHaveBeenCalledWith('csv');
  });

  it('calls downloadTemplate("xlsx") from upload section', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Excel Template'));
    expect(mockDownloadTemplate).toHaveBeenCalledWith('xlsx');
  });

  it('calls downloadReferenceData from upload section', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Available Classes'));
    expect(mockDownloadReferenceData).toHaveBeenCalledOnce();
  });

  it('does not render StudentImportPreview when parsedData is empty', () => {
    renderComponent();
    expect(screen.queryByTestId('student-preview')).toBeNull();
  });

  it('does not render StudentImportValidation when no errors', () => {
    renderComponent();
    expect(screen.queryByTestId('student-validation')).toBeNull();
  });

  it('does not show progress bar initially', () => {
    renderComponent();
    expect(screen.queryByTestId('progress')).toBeNull();
  });

  it('does not show import result alert initially', () => {
    renderComponent();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
