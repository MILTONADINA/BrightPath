/**
 * Tests for StaffImport component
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
const mockDownloadDepartments = vi.fn();
const mockDownloadRolesList = vi.fn();
const mockDownloadAvailableClasses = vi.fn();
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
  downloadDepartments: mockDownloadDepartments,
  downloadRolesList: mockDownloadRolesList,
  downloadAvailableClasses: mockDownloadAvailableClasses,
  handleFileUpload: mockHandleFileUpload,
  handleImport: mockHandleImport,
};

vi.mock('@/components/onboarding/steps/imports/hooks/useStaffImportLogic', () => ({
  useStaffImportLogic: () => defaultHookReturn,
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

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: { children: React.ReactNode }) => React.createElement('table', {}, children),
  TableBody: ({ children }: { children: React.ReactNode }) => React.createElement('tbody', {}, children),
  TableCell: ({ children }: { children: React.ReactNode }) => React.createElement('td', {}, children),
  TableHead: ({ children }: { children: React.ReactNode }) => React.createElement('th', {}, children),
  TableHeader: ({ children }: { children: React.ReactNode }) => React.createElement('thead', {}, children),
  TableRow: ({ children }: { children: React.ReactNode }) => React.createElement('tr', {}, children),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

import { StaffImport } from '@/components/onboarding/steps/imports/StaffImport';

describe('StaffImport', () => {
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

  it('renders card description', () => {
    renderComponent();
    expect(screen.getByText(/Upload a CSV or Excel file with staff information/)).toBeTruthy();
  });

  it('renders Download CSV Template button', () => {
    renderComponent();
    expect(screen.getByText('Download CSV Template')).toBeTruthy();
  });

  it('renders Download Excel Template button', () => {
    renderComponent();
    expect(screen.getByText('Download Excel Template')).toBeTruthy();
  });

  it('renders Download Departments button', () => {
    renderComponent();
    expect(screen.getByText('Download Departments')).toBeTruthy();
  });

  it('renders Download Roles List button', () => {
    renderComponent();
    expect(screen.getByText('Download Roles List')).toBeTruthy();
  });

  it('renders Download Available Classes button', () => {
    renderComponent();
    expect(screen.getByText('Download Available Classes')).toBeTruthy();
  });

  it('renders Upload File button', () => {
    renderComponent();
    expect(screen.getByText('Upload File')).toBeTruthy();
  });

  it('calls downloadTemplate("csv") when CSV button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download CSV Template'));
    expect(mockDownloadTemplate).toHaveBeenCalledWith('csv');
  });

  it('calls downloadTemplate("xlsx") when Excel button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Excel Template'));
    expect(mockDownloadTemplate).toHaveBeenCalledWith('xlsx');
  });

  it('calls downloadDepartments when Departments button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Departments'));
    expect(mockDownloadDepartments).toHaveBeenCalledOnce();
  });

  it('calls downloadRolesList when Roles List button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Roles List'));
    expect(mockDownloadRolesList).toHaveBeenCalledOnce();
  });

  it('calls downloadAvailableClasses when Available Classes button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Available Classes'));
    expect(mockDownloadAvailableClasses).toHaveBeenCalledOnce();
  });

  it('renders hidden file input with correct accept attribute', () => {
    renderComponent();
    const fileInput = screen.getByLabelText('Upload staff file') as HTMLInputElement;
    expect(fileInput.accept).toBe('.csv,.xlsx,.xls');
  });

  it('does not show validating alert initially', () => {
    renderComponent();
    expect(screen.queryByText('Validating file...')).toBeNull();
  });

  it('does not show progress bar initially', () => {
    renderComponent();
    expect(screen.queryByTestId('progress')).toBeNull();
  });
});
