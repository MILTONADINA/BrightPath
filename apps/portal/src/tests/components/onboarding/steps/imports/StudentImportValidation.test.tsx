/**
 * Tests for StudentImportValidation component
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

import { StudentImportValidation } from '@/components/onboarding/steps/imports/StudentImportValidation';

type ValidationError = { row: number; field: string; message: string; value?: string };

describe('StudentImportValidation', () => {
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
            React.createElement(StudentImportValidation, { validationErrors }),
          ),
        ),
      ),
    );

  it('renders null when validationErrors is empty', () => {
    const { container } = renderComponent([]);
    expect(container.textContent).toBe('');
  });

  it('renders destructive alert when errors exist', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'email', message: 'Invalid email' }];
    renderComponent(errors);
    const alert = screen.getByRole('alert');
    expect(alert).toBeTruthy();
  });

  it('shows count of validation errors', () => {
    const errors: ValidationError[] = [
      { row: 2, field: 'email', message: 'Invalid email' },
      { row: 3, field: 'full_name', message: 'Name is required' },
    ];
    renderComponent(errors);
    expect(screen.getByText(/Found 2 validation errors/)).toBeTruthy();
  });

  it('renders Validation Errors card heading', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'email', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('Validation Errors')).toBeTruthy();
  });

  it('renders all column headers', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'email', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('Row')).toBeTruthy();
    expect(screen.getByText('Field')).toBeTruthy();
    expect(screen.getByText('Error')).toBeTruthy();
    expect(screen.getByText('Value')).toBeTruthy();
  });

  it('renders error row number in table', () => {
    const errors: ValidationError[] = [{ row: 9, field: 'email', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('9')).toBeTruthy();
  });

  it('renders error field name in table', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'admission_number', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('admission_number')).toBeTruthy();
  });

  it('renders error message in table', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'email', message: 'Invalid email format' }];
    renderComponent(errors);
    expect(screen.getByText('Invalid email format')).toBeTruthy();
  });

  it('renders error value when provided', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'email', message: 'Invalid', value: 'not-an-email' }];
    renderComponent(errors);
    expect(screen.getByText('not-an-email')).toBeTruthy();
  });

  it('renders "-" when error value is absent', () => {
    const errors: ValidationError[] = [{ row: 2, field: 'full_name', message: 'Required' }];
    renderComponent(errors);
    expect(screen.getByText('-')).toBeTruthy();
  });

  it('renders all error rows when multiple errors present', () => {
    const errors: ValidationError[] = [
      { row: 2, field: 'email', message: 'Invalid email' },
      { row: 3, field: 'full_name', message: 'Name is required' },
      { row: 4, field: 'admission_number', message: 'Duplicate number', value: 'ADM001' },
    ];
    renderComponent(errors);
    expect(screen.getByText('Invalid email')).toBeTruthy();
    expect(screen.getByText('Name is required')).toBeTruthy();
    expect(screen.getByText('Duplicate number')).toBeTruthy();
    expect(screen.getByText('ADM001')).toBeTruthy();
  });
});
