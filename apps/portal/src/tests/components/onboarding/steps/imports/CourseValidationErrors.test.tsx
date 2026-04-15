/**
 * Tests for CourseValidationErrors component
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

import { CourseValidationErrors } from '@/components/onboarding/steps/imports/CourseValidationErrors';

type ValidationError = { row: number; field: string; message: string; value?: string };

describe('CourseValidationErrors', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (validationErrors: ValidationError[]) =>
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
            React.createElement(CourseValidationErrors, { validationErrors }),
          ),
        ),
      ),
    );

  it('renders null when validationErrors is empty', () => {
    const { container } = renderComponent([]);
    expect(container.textContent).toBe('');
  });

  it('renders alert when errors are present', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'code', message: 'Code is required' }];
    renderComponent(errors);
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('shows count of errors in alert', () => {
    const errors: ValidationError[] = [
      { row: 2, field: 'code', message: 'Code is required' },
      { row: 3, field: 'name', message: 'Name is required' },
      { row: 4, field: 'program', message: 'Program not found' },
    ];
    renderComponent(errors);
    expect(screen.getByText(/Found 3 validation errors/)).toBeTruthy();
  });

  it('renders Validation Errors card heading', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'code', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('Validation Errors')).toBeTruthy();
  });

  it('renders column headers Row, Field, Error, Value', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'code', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('Row')).toBeTruthy();
    expect(screen.getByText('Field')).toBeTruthy();
    expect(screen.getByText('Error')).toBeTruthy();
    expect(screen.getByText('Value')).toBeTruthy();
  });

  it('renders error row number', () => {
    const errors: ValidationError[] = [{ row: 7, field: 'code', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('7')).toBeTruthy();
  });

  it('renders error field name', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'program', message: 'Not found' }];
    renderComponent(errors);
    expect(screen.getByText('program')).toBeTruthy();
  });

  it('renders error message', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'code', message: 'Duplicate course code' }];
    renderComponent(errors);
    expect(screen.getByText('Duplicate course code')).toBeTruthy();
  });

  it('renders error value when provided', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'code', message: 'Duplicate', value: 'MATH101' }];
    renderComponent(errors);
    expect(screen.getByText('MATH101')).toBeTruthy();
  });

  it('renders "-" when value is absent', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'code', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('-')).toBeTruthy();
  });

  it('renders multiple validation error rows', () => {
    const errors: ValidationError[] = [
      { row: 2, field: 'code', message: 'Required' },
      { row: 3, field: 'program', message: 'Not found', value: 'BadProgram' },
    ];
    renderComponent(errors);
    expect(screen.getByText('Required')).toBeTruthy();
    expect(screen.getByText('Not found')).toBeTruthy();
  });
});
