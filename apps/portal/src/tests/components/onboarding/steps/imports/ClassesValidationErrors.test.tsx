/**
 * Tests for ClassesValidationErrors component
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

import { ClassesValidationErrors } from '@/components/onboarding/steps/imports/ClassesValidationErrors';

type ValidationError = { row: number; field: string; message: string; value?: string };

describe('ClassesValidationErrors', () => {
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
            React.createElement(ClassesValidationErrors, { validationErrors }),
          ),
        ),
      ),
    );

  it('renders null when validationErrors is empty', () => {
    const { container } = renderComponent([]);
    expect(container.textContent).toBe('');
  });

  it('renders destructive alert when errors exist', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'name', message: 'Name is required' }];
    renderComponent(errors);
    const alert = screen.getByRole('alert');
    expect(alert).toBeTruthy();
  });

  it('shows count of validation errors', () => {
    const errors: ValidationError[] = [
      { row: 2, field: 'name', message: 'Name is required' },
      { row: 3, field: 'program', message: 'Program is required' },
    ];
    renderComponent(errors);
    expect(screen.getByText(/Found 2 validation errors/)).toBeTruthy();
  });

  it('renders Validation Errors card heading', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'name', message: 'Name is required' }];
    renderComponent(errors);
    expect(screen.getByText('Validation Errors')).toBeTruthy();
  });

  it('renders all column headers', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'name', message: 'Err' }];
    renderComponent(errors);
    expect(screen.getByText('Row')).toBeTruthy();
    expect(screen.getByText('Field')).toBeTruthy();
    expect(screen.getByText('Error')).toBeTruthy();
    expect(screen.getByText('Value')).toBeTruthy();
  });

  it('renders row number in error table', () => {
    const errors: ValidationError[] = [{ row: 5, field: 'name', message: 'Name is required' }];
    renderComponent(errors);
    expect(screen.getByText('5')).toBeTruthy();
  });

  it('renders field name in error table', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'capacity', message: 'Must be a number' }];
    renderComponent(errors);
    expect(screen.getByText('capacity')).toBeTruthy();
  });

  it('renders error message in table', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'name', message: 'Name is required' }];
    renderComponent(errors);
    expect(screen.getByText('Name is required')).toBeTruthy();
  });

  it('renders error value when provided', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'capacity', message: 'Invalid', value: 'abc' }];
    renderComponent(errors);
    expect(screen.getByText('abc')).toBeTruthy();
  });

  it('renders "-" when error value is absent', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'name', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('-')).toBeTruthy();
  });

  it('renders multiple error rows', () => {
    const errors: ValidationError[] = [
      { row: 2, field: 'name', message: 'Required' },
      { row: 3, field: 'program', message: 'Program not found' },
    ];
    renderComponent(errors);
    expect(screen.getByText('Required')).toBeTruthy();
    expect(screen.getByText('Program not found')).toBeTruthy();
  });
});
