/**
 * Tests for ClassesPreviewTable component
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

import { ClassesPreviewTable } from '@/components/onboarding/steps/imports/ClassesPreviewTable';
import type { ImportResult } from '@/components/onboarding/steps/imports/hooks/classesImportTypes';

type ParsedClass = {
  row: number;
  name: string;
  program: string;
  capacity?: number;
  academic_year?: string;
};

describe('ClassesPreviewTable', () => {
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
    parsedData: ParsedClass[];
    importResult?: ImportResult | null;
    hasValidationErrors?: boolean;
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
            React.createElement(ClassesPreviewTable, {
              importResult: null,
              hasValidationErrors: false,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders null when parsedData is empty', () => {
    const { container } = renderComponent({ parsedData: [] });
    expect(container.textContent).toBe('');
  });

  it('renders parsed rows alert when parsedData is non-empty and no importResult', () => {
    const data: ParsedClass[] = [{ row: 2, name: 'Form 1A', program: 'Science' }];
    renderComponent({ parsedData: data, importResult: null });
    expect(screen.getByText(/Parsed 1 rows from file/)).toBeTruthy();
  });

  it('does not show parsed rows alert when importResult is set', () => {
    const data: ParsedClass[] = [{ row: 2, name: 'Form 1A', program: 'Science' }];
    renderComponent({ parsedData: data, importResult: { total: 1, successful: 1, failed: 0, errors: [] } });
    expect(screen.queryByText(/Parsed/)).toBeNull();
  });

  it('renders preview table when no validation errors and no import result', () => {
    const data: ParsedClass[] = [{ row: 2, name: 'Form 1A', program: 'Science', capacity: 30 }];
    renderComponent({ parsedData: data, hasValidationErrors: false, importResult: null });
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.getByText(/Preview/)).toBeTruthy();
  });

  it('does not render preview table when hasValidationErrors=true', () => {
    const data: ParsedClass[] = [{ row: 2, name: 'Form 1A', program: 'Science' }];
    renderComponent({ parsedData: data, hasValidationErrors: true, importResult: null });
    // alert rendered but preview card suppressed
    expect(screen.queryByText(/Preview/)).toBeNull();
  });

  it('renders class name in table row', () => {
    const data: ParsedClass[] = [{ row: 2, name: 'Form 2B', program: 'Arts', capacity: 25 }];
    renderComponent({ parsedData: data });
    expect(screen.getByText('Form 2B')).toBeTruthy();
  });

  it('renders program in table row', () => {
    const data: ParsedClass[] = [{ row: 2, name: 'Form 2B', program: 'Arts' }];
    renderComponent({ parsedData: data });
    expect(screen.getByText('Arts')).toBeTruthy();
  });

  it('renders "-" for missing capacity', () => {
    const data: ParsedClass[] = [{ row: 2, name: 'Form 1A', program: 'Science', capacity: undefined }];
    renderComponent({ parsedData: data });
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
  });

  it('shows "Showing first 10 of N" when more than 10 rows', () => {
    const data: ParsedClass[] = Array.from({ length: 15 }, (_, i) => ({
      row: i + 2,
      name: `Class ${i + 1}`,
      program: 'General',
    }));
    renderComponent({ parsedData: data });
    expect(screen.getByText(/Showing first 10 of 15 classes/)).toBeTruthy();
  });

  it('renders all column headers', () => {
    const data: ParsedClass[] = [{ row: 2, name: 'A', program: 'B' }];
    renderComponent({ parsedData: data });
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Program')).toBeTruthy();
    expect(screen.getByText('Capacity')).toBeTruthy();
    expect(screen.getByText('Academic Year')).toBeTruthy();
  });
});
