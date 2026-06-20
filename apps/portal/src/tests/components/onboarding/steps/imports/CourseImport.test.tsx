/**
 * Tests for CourseImport component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── Lib / API mocks ───────────────────────────────────────────────────────────
vi.mock('@/lib/api/course-import', () => ({
  getCourseImportContext: vi.fn().mockResolvedValue({ profile: { tenant_id: 't1', school_id: 's1' } }),
  checkDuplicateCourseCode: vi.fn().mockResolvedValue(null),
  getProgramByName: vi.fn().mockResolvedValue({ id: 'prog-1' }),
  getDepartmentByName: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: vi.fn().mockResolvedValue({ data: { id: 'course-1' } }) },
}));

vi.mock('@/lib/analytics', () => ({
  Analytics: {
    trackImportCommitted: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), log: vi.fn(), warn: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: vi.fn() }));

// ── Hook mocks ────────────────────────────────────────────────────────────────
const mockFileInputRef = { current: { click: vi.fn() } };
const mockHandleFileUpload = vi.fn();
const mockDownloadTemplate = vi.fn();
const mockDownloadPrograms = vi.fn();
const mockDownloadDepartments = vi.fn();

let mockParsedData: unknown[] = [];

vi.mock('@/components/onboarding/steps/imports/hooks/useCourseParser', () => ({
  useCourseParser: () => ({
    isValidating: false,
    parsedData: mockParsedData,
    validationErrors: [],
    fileInputRef: mockFileInputRef,
    handleFileUpload: mockHandleFileUpload,
  }),
}));

vi.mock('@/components/onboarding/steps/imports/hooks/useCourseTemplates', () => ({
  useCourseTemplates: () => ({
    downloadTemplate: mockDownloadTemplate,
    downloadPrograms: mockDownloadPrograms,
    downloadDepartments: mockDownloadDepartments,
  }),
}));

// ── Hook for toast ────────────────────────────────────────────────────────────
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

// ── Child component mocks ─────────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/imports/CoursePreviewTable', () => ({
  CoursePreviewTable: ({ parsedData }: { parsedData: unknown[] }) =>
    React.createElement('div', { 'data-testid': 'course-preview-table' }, `${parsedData.length} rows`),
}));

vi.mock('@/components/onboarding/steps/imports/CourseValidationErrors', () => ({
  CourseValidationErrors: ({ validationErrors }: { validationErrors: unknown[] }) =>
    validationErrors.length > 0
      ? React.createElement('div', { 'data-testid': 'course-validation-errors' }, `${validationErrors.length} errors`)
      : null,
}));

vi.mock('@/components/onboarding/steps/imports/CourseImportProgress', () => ({
  CourseImportProgress: ({ parsedDataLength, hasValidationErrors, onImport }: {
    parsedDataLength: number; hasValidationErrors: boolean; onImport: () => void;
  }) =>
    React.createElement('div', { 'data-testid': 'course-import-progress' },
      !hasValidationErrors && parsedDataLength > 0
        ? React.createElement('button', { onClick: onImport, 'data-testid': 'do-import-btn' }, 'Import Courses')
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
  Button: ({ children, onClick, disabled }: {
    children: React.ReactNode; onClick?: () => void; disabled?: boolean;
  }) => React.createElement('button', { onClick, disabled }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => React.createElement('div', { role: 'status' }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

import { CourseImport } from '@/components/onboarding/steps/imports/CourseImport';
import { backendApi } from '@/lib/backend-api';

describe('CourseImport', () => {
  let queryClient: QueryClient;
  const mockOnComplete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockParsedData = [];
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
            React.createElement(CourseImport, {
              onComplete: mockOnComplete,
              correlationId: 'test-corr-id',
            }),
          ),
        ),
      ),
    );

  it('renders Import Academic Courses title', () => {
    renderComponent();
    expect(screen.getByText('Import Academic Courses')).toBeTruthy();
  });

  it('renders card description', () => {
    renderComponent();
    expect(screen.getByText(/Upload CSV or Excel file with academic subjects/)).toBeTruthy();
  });

  it('renders Download CSV Template button', () => {
    renderComponent();
    expect(screen.getByText('Download CSV Template')).toBeTruthy();
  });

  it('renders Download Excel Template button', () => {
    renderComponent();
    expect(screen.getByText('Download Excel Template')).toBeTruthy();
  });

  it('renders Download Programs button', () => {
    renderComponent();
    expect(screen.getByText('Download Programs')).toBeTruthy();
  });

  it('renders Download Departments button', () => {
    renderComponent();
    expect(screen.getByText('Download Departments')).toBeTruthy();
  });

  it('renders Upload File button', () => {
    renderComponent();
    expect(screen.getByText('Upload File')).toBeTruthy();
  });

  it('calls downloadTemplate("csv") when CSV Template button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download CSV Template'));
    expect(mockDownloadTemplate).toHaveBeenCalledWith('csv');
  });

  it('calls downloadTemplate("xlsx") when Excel Template button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Excel Template'));
    expect(mockDownloadTemplate).toHaveBeenCalledWith('xlsx');
  });

  it('calls downloadPrograms when Download Programs button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Programs'));
    expect(mockDownloadPrograms).toHaveBeenCalledOnce();
  });

  it('calls downloadDepartments when Download Departments button clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Download Departments'));
    expect(mockDownloadDepartments).toHaveBeenCalledOnce();
  });

  it('renders hidden file input with correct accept types', () => {
    renderComponent();
    const fileInput = screen.getByLabelText('Upload courses file') as HTMLInputElement;
    expect(fileInput.accept).toBe('.csv,.xlsx,.xls');
  });

  it('renders course import progress component', () => {
    renderComponent();
    expect(screen.getByTestId('course-import-progress')).toBeTruthy();
  });

  it('does not show validating alert when not validating', () => {
    renderComponent();
    expect(screen.queryByText('Validating file...')).toBeNull();
  });

  it('POSTs the CreateCourseDto contract (course_code/course_name/credit_hours/level/program_id) without forbidden keys', async () => {
    mockParsedData = [
      { row: 2, code: 'MATH101', name: 'Algebra', program: 'BSc Math', credits: 3 },
    ];
    renderComponent();

    fireEvent.click(screen.getByTestId('do-import-btn'));

    await waitFor(() =>
      expect(vi.mocked(backendApi.post)).toHaveBeenCalledWith(
        '/academic/courses',
        {
          course_code: 'MATH101',
          course_name: 'Algebra',
          credit_hours: 3,
          level: 1,
          program_id: 'prog-1',
        },
      ),
    );

    // None of the rejected keys may be present in the payload.
    const body = vi.mocked(backendApi.post).mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('code');
    expect(body).not.toHaveProperty('name');
    expect(body).not.toHaveProperty('credits');
    expect(body).not.toHaveProperty('department_id');
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).not.toHaveProperty('school_id');
  });

  it('coerces a non-integer credits value to a non-negative integer credit_hours', async () => {
    mockParsedData = [
      { row: 3, code: 'ENG201', name: 'Composition', program: 'BA English', credits: 2.9 },
    ];
    renderComponent();

    fireEvent.click(screen.getByTestId('do-import-btn'));

    await waitFor(() => expect(vi.mocked(backendApi.post)).toHaveBeenCalled());
    const body = vi.mocked(backendApi.post).mock.calls[0][1] as { credit_hours: number };
    expect(body.credit_hours).toBe(2);
  });
});
