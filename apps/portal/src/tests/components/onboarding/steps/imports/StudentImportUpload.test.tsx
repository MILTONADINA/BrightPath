/**
 * Tests for StudentImportUpload component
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
  }) => React.createElement('button', { onClick, disabled }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => React.createElement('div', { role: 'status' }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

import { StudentImportUpload } from '@/components/onboarding/steps/imports/StudentImportUpload';

describe('StudentImportUpload', () => {
  let queryClient: QueryClient;
  const mockDownloadTemplate = vi.fn();
  const mockDownloadReferenceData = vi.fn();
  const mockHandleFileUpload = vi.fn();
  // The component attaches this ref to its hidden file input on mount.
  const mockFileInputRef = React.createRef<HTMLInputElement>();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props: Partial<{
    isValidating: boolean;
    isImporting: boolean;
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
            React.createElement(StudentImportUpload, {
              isValidating: false,
              isImporting: false,
              fileInputRef: mockFileInputRef,
              downloadTemplate: mockDownloadTemplate,
              downloadReferenceData: mockDownloadReferenceData,
              handleFileUpload: mockHandleFileUpload,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Download CSV Template button', () => {
    renderComponent();
    expect(screen.getByText('Download CSV Template')).toBeTruthy();
  });

  it('renders Download Excel Template button', () => {
    renderComponent();
    expect(screen.getByText('Download Excel Template')).toBeTruthy();
  });

  it('renders Download Available Classes button', () => {
    renderComponent();
    expect(screen.getByText('Download Available Classes')).toBeTruthy();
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

  it('calls downloadReferenceData when Available Classes button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Available Classes'));
    expect(mockDownloadReferenceData).toHaveBeenCalledOnce();
  });

  it('Upload File button is not disabled when idle', () => {
    renderComponent();
    const btn = screen.getByText('Upload File');
    expect(btn.hasAttribute('disabled')).toBe(false);
  });

  it('Upload File button is disabled when isValidating=true', () => {
    renderComponent({ isValidating: true });
    const btn = screen.getByText('Upload File');
    expect(btn.hasAttribute('disabled')).toBe(true);
  });

  it('Upload File button is disabled when isImporting=true', () => {
    renderComponent({ isImporting: true });
    const btn = screen.getByText('Upload File');
    expect(btn.hasAttribute('disabled')).toBe(true);
  });

  it('does not show validating alert when not validating', () => {
    renderComponent();
    expect(screen.queryByText('Validating file...')).toBeNull();
  });

  it('shows validating alert when isValidating=true', () => {
    renderComponent({ isValidating: true });
    expect(screen.getByText('Validating file...')).toBeTruthy();
  });

  it('renders hidden file input with correct accept and aria-label', () => {
    renderComponent();
    const input = screen.getByLabelText('Upload students file') as HTMLInputElement;
    expect(input.accept).toBe('.csv,.xlsx,.xls');
  });

  it('clicking Upload File does not throw', () => {
    renderComponent();
    expect(() => fireEvent.click(screen.getByText('Upload File'))).not.toThrow();
  });
});
