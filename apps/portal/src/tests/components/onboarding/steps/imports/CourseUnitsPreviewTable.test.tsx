/**
 * Tests for CourseUnitsPreviewTable (ValidationErrorsTable + PreviewTable) components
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
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: { children: React.ReactNode; variant?: string }) =>
    React.createElement('div', { role: 'alert', 'data-variant': variant }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', {}, children),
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

import { ValidationErrorsTable, PreviewTable } from '@/components/onboarding/steps/imports/CourseUnitsPreviewTable';

type ValidationError = { row: number; field: string; message: string; value?: string };
type ParsedCourseUnit = {
  row: number;
  course_code: string;
  unit_code: string;
  unit_name: string;
  credits?: number;
  order_number?: number;
};

describe('ValidationErrorsTable', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderValidationTable = (validationErrors: ValidationError[]) =>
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
            React.createElement(ValidationErrorsTable, { validationErrors }),
          ),
        ),
      ),
    );

  it('renders null when validationErrors is empty', () => {
    const { container } = renderValidationTable([]);
    expect(container.textContent).toBe('');
  });

  it('shows error count in alert', () => {
    const errors: ValidationError[] = [
      { row: 2, field: 'unit_code', message: 'Unit code is required' },
      { row: 3, field: 'course_code', message: 'Course code is required' },
    ];
    renderValidationTable(errors);
    expect(screen.getByText(/Found 2 validation errors/)).toBeTruthy();
  });

  it('renders Validation Errors heading', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'unit_code', message: 'Required' }];
    renderValidationTable(errors);
    expect(screen.getByText('Validation Errors')).toBeTruthy();
  });

  it('renders all column headers', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'unit_code', message: 'Required' }];
    renderValidationTable(errors);
    expect(screen.getByText('Row')).toBeTruthy();
    expect(screen.getByText('Field')).toBeTruthy();
    expect(screen.getByText('Error')).toBeTruthy();
    expect(screen.getByText('Value')).toBeTruthy();
  });

  it('renders error field and message', () => {
    const errors: ValidationError[] = [{ row: 4, field: 'credits', message: 'Must be positive', value: '-1' }];
    renderValidationTable(errors);
    expect(screen.getByText('credits')).toBeTruthy();
    expect(screen.getByText('Must be positive')).toBeTruthy();
    expect(screen.getByText('-1')).toBeTruthy();
  });

  it('shows "-" when error value is absent', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'unit_name', message: 'Required' }];
    renderValidationTable(errors);
    expect(screen.getByText('-')).toBeTruthy();
  });
});

describe('PreviewTable', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderPreviewTable = (parsedData: ParsedCourseUnit[]) =>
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
            React.createElement(PreviewTable, { parsedData }),
          ),
        ),
      ),
    );

  it('renders Preview heading with count', () => {
    const data: ParsedCourseUnit[] = [
      { row: 2, course_code: 'MATH101', unit_code: 'UNIT1', unit_name: 'Algebra' },
    ];
    renderPreviewTable(data);
    expect(screen.getByText(/Preview \(1 course units\)/)).toBeTruthy();
  });

  it('renders all column headers', () => {
    const data: ParsedCourseUnit[] = [
      { row: 2, course_code: 'MATH101', unit_code: 'UNIT1', unit_name: 'Algebra' },
    ];
    renderPreviewTable(data);
    expect(screen.getByText('Course Code')).toBeTruthy();
    expect(screen.getByText('Unit Code')).toBeTruthy();
    expect(screen.getByText('Unit Name')).toBeTruthy();
    expect(screen.getByText('Credits')).toBeTruthy();
    expect(screen.getByText('Order')).toBeTruthy();
  });

  it('renders course_code and unit_code values', () => {
    const data: ParsedCourseUnit[] = [
      { row: 2, course_code: 'PHYS202', unit_code: 'UNIT3', unit_name: 'Mechanics' },
    ];
    renderPreviewTable(data);
    expect(screen.getByText('PHYS202')).toBeTruthy();
    expect(screen.getByText('UNIT3')).toBeTruthy();
  });

  it('renders "-" when credits is absent', () => {
    const data: ParsedCourseUnit[] = [
      { row: 2, course_code: 'C1', unit_code: 'U1', unit_name: 'Test', credits: undefined },
    ];
    renderPreviewTable(data);
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
  });

  it('renders "-" instead of inventing order 1 when order is absent', () => {
    const data: ParsedCourseUnit[] = [
      { row: 2, course_code: 'C1', unit_code: 'U1', unit_name: 'Test', credits: 4 },
    ];
    renderPreviewTable(data);

    const row = screen.getByText('U1').closest('tr');
    expect(row?.textContent).toContain('-');
    expect(row?.textContent).not.toMatch(/Test41$/);
  });

  it('shows "Showing first 10 of N" when more than 10 rows', () => {
    const data: ParsedCourseUnit[] = Array.from({ length: 13 }, (_, i) => ({
      row: i + 2,
      course_code: 'C1',
      unit_code: `U${i}`,
      unit_name: `Unit ${i}`,
    }));
    renderPreviewTable(data);
    expect(screen.getByText(/Showing first 10 of 13 course units/)).toBeTruthy();
  });
});
