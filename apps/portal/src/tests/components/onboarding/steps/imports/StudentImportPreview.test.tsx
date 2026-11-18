/**
 * Tests for StudentImportPreview component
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
  Alert: ({ children }: { children: React.ReactNode }) => React.createElement('div', { role: 'status' }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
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

import { StudentImportPreview } from '@/components/onboarding/steps/imports/StudentImportPreview';

import type { ParsedStudent } from '@/components/onboarding/steps/imports/hooks/useStudentImportParse';

type PreviewFields = Pick<
  ParsedStudent,
  'row' | 'full_name' | 'email' | 'admission_number' | 'date_of_birth' | 'guardian_name'
>;

/** Fills the columns the preview never renders with empty CSV cells. */
const student = (fields: PreviewFields): ParsedStudent => ({
  phone: '',
  gender: '',
  admission_date: '',
  guardian_phone: '',
  guardian_email: '',
  guardian_relationship: '',
  ...fields,
});

describe('StudentImportPreview', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props: {
    parsedData: ParsedStudent[];
    hasImportResult: boolean;
    hasValidationErrors: boolean;
  }) =>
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
            React.createElement(StudentImportPreview, props),
          ),
        ),
      ),
    );

  it('renders null when parsedData is empty', () => {
    const { container } = renderComponent({
      parsedData: [],
      hasImportResult: false,
      hasValidationErrors: false,
    });
    expect(container.textContent).toBe('');
  });

  it('shows parsed rows alert when data present and no import result', () => {
    const data: ParsedStudent[] = [student({
      row: 2, full_name: 'Alice', email: 'a@x.com',
      admission_number: 'ADM001', date_of_birth: '2010-01-01', guardian_name: 'Bob',
    })];
    renderComponent({ parsedData: data, hasImportResult: false, hasValidationErrors: false });
    expect(screen.getByText(/Parsed 1 rows from CSV file/)).toBeTruthy();
  });

  it('hides parsed rows alert when hasImportResult=true', () => {
    const data: ParsedStudent[] = [student({
      row: 2, full_name: 'Alice', email: 'a@x.com',
      admission_number: 'ADM001', date_of_birth: '2010-01-01', guardian_name: 'Bob',
    })];
    renderComponent({ parsedData: data, hasImportResult: true, hasValidationErrors: false });
    expect(screen.queryByText(/Parsed/)).toBeNull();
  });

  it('renders preview card when no validation errors and no import result', () => {
    const data: ParsedStudent[] = [student({
      row: 2, full_name: 'Alice', email: 'a@x.com',
      admission_number: 'ADM001', date_of_birth: '2010-01-01', guardian_name: 'Bob',
    })];
    renderComponent({ parsedData: data, hasImportResult: false, hasValidationErrors: false });
    expect(screen.getByText(/Preview \(1 students\)/)).toBeTruthy();
  });

  it('hides preview card when hasValidationErrors=true', () => {
    const data: ParsedStudent[] = [student({
      row: 2, full_name: 'Alice', email: 'a@x.com',
      admission_number: 'ADM001', date_of_birth: '2010-01-01', guardian_name: 'Bob',
    })];
    renderComponent({ parsedData: data, hasImportResult: false, hasValidationErrors: true });
    expect(screen.queryByText(/Preview/)).toBeNull();
  });

  it('renders all column headers in preview table', () => {
    const data: ParsedStudent[] = [student({
      row: 2, full_name: 'Alice', email: 'a@x.com',
      admission_number: 'ADM001', date_of_birth: '2010-01-01', guardian_name: 'Bob',
    })];
    renderComponent({ parsedData: data, hasImportResult: false, hasValidationErrors: false });
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByText('Admission #')).toBeTruthy();
    expect(screen.getByText('DOB')).toBeTruthy();
    expect(screen.getByText('Guardian')).toBeTruthy();
  });

  it('renders student data in table row', () => {
    const data: ParsedStudent[] = [student({
      row: 2, full_name: 'Jane Doe', email: 'jane@school.com',
      admission_number: 'ADM007', date_of_birth: '2009-05-12', guardian_name: 'John Doe',
    })];
    renderComponent({ parsedData: data, hasImportResult: false, hasValidationErrors: false });
    expect(screen.getByText('Jane Doe')).toBeTruthy();
    expect(screen.getByText('jane@school.com')).toBeTruthy();
    expect(screen.getByText('ADM007')).toBeTruthy();
  });

  it('shows "Showing first 10 of N" when more than 10 rows', () => {
    const data: ParsedStudent[] = Array.from({ length: 15 }, (_, i) => student({
      row: i + 2,
      full_name: `Student ${i}`,
      email: `s${i}@x.com`,
      admission_number: `ADM${i}`,
      date_of_birth: '2010-01-01',
      guardian_name: `Guardian ${i}`,
    }));
    renderComponent({ parsedData: data, hasImportResult: false, hasValidationErrors: false });
    expect(screen.getByText(/Showing first 10 of 15 students/)).toBeTruthy();
  });

  it('does not show overflow message when 10 or fewer rows', () => {
    const data: ParsedStudent[] = Array.from({ length: 5 }, (_, i) => student({
      row: i + 2,
      full_name: `Student ${i}`,
      email: `s${i}@x.com`,
      admission_number: `ADM${i}`,
      date_of_birth: '2010-01-01',
      guardian_name: `Guardian ${i}`,
    }));
    renderComponent({ parsedData: data, hasImportResult: false, hasValidationErrors: false });
    expect(screen.queryByText(/Showing first/)).toBeNull();
  });
});
