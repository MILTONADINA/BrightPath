/**
 * Tests for CoursePreviewTable component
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

import { CoursePreviewTable } from '@/components/onboarding/steps/imports/CoursePreviewTable';

type ParsedCourse = {
  row: number;
  code: string;
  name: string;
  program: string;
  credits?: number;
  description?: string;
};

describe('CoursePreviewTable', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (parsedData: ParsedCourse[]) =>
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
            React.createElement(CoursePreviewTable, { parsedData }),
          ),
        ),
      ),
    );

  it('returns null when parsedData is empty', () => {
    const { container } = renderComponent([]);
    expect(container.textContent).toBe('');
  });

  it('renders Preview heading with count', () => {
    const data: ParsedCourse[] = [{ row: 2, code: 'MATH101', name: 'Algebra', program: 'Science' }];
    renderComponent(data);
    expect(screen.getByText(/Preview \(1 courses\)/)).toBeTruthy();
  });

  it('renders all column headers', () => {
    const data: ParsedCourse[] = [{ row: 2, code: 'MATH101', name: 'Algebra', program: 'Science' }];
    renderComponent(data);
    expect(screen.getByText('Code')).toBeTruthy();
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Program')).toBeTruthy();
    expect(screen.getByText('Credits')).toBeTruthy();
    expect(screen.getByText('Description')).toBeTruthy();
  });

  it('renders course code in table', () => {
    const data: ParsedCourse[] = [{ row: 2, code: 'PHYS202', name: 'Physics', program: 'Science' }];
    renderComponent(data);
    expect(screen.getByText('PHYS202')).toBeTruthy();
  });

  it('renders course name in table', () => {
    const data: ParsedCourse[] = [{ row: 2, code: 'CHEM101', name: 'Chemistry Basics', program: 'Science' }];
    renderComponent(data);
    expect(screen.getByText('Chemistry Basics')).toBeTruthy();
  });

  it('renders program in table', () => {
    const data: ParsedCourse[] = [{ row: 2, code: 'ENG101', name: 'English', program: 'Humanities' }];
    renderComponent(data);
    expect(screen.getByText('Humanities')).toBeTruthy();
  });

  it('renders a supplied description', () => {
    const data: ParsedCourse[] = [{ row: 2, code: 'ENG101', name: 'English', program: 'Humanities', description: 'Language foundations' }];
    renderComponent(data);
    expect(screen.getByText('Language foundations')).toBeTruthy();
  });

  it('renders "-" for missing credits', () => {
    const data: ParsedCourse[] = [{ row: 2, code: 'ENG101', name: 'English', program: 'Humanities', credits: undefined }];
    renderComponent(data);
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
  });

  it('shows "Showing first 10 of N" when more than 10 rows', () => {
    const data: ParsedCourse[] = Array.from({ length: 12 }, (_, i) => ({
      row: i + 2,
      code: `CODE${i}`,
      name: `Course ${i}`,
      program: 'General',
    }));
    renderComponent(data);
    expect(screen.getByText(/Showing first 10 of 12 courses/)).toBeTruthy();
  });

  it('does not show overflow message when 10 or fewer rows', () => {
    const data: ParsedCourse[] = Array.from({ length: 5 }, (_, i) => ({
      row: i + 2,
      code: `CODE${i}`,
      name: `Course ${i}`,
      program: 'General',
    }));
    renderComponent(data);
    expect(screen.queryByText(/Showing first/)).toBeNull();
  });
});
