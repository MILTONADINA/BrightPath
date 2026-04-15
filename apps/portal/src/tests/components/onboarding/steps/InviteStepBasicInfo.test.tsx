/**
 * Tests for InviteStepBasicInfo component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI component mocks ──────────────────────────────────────────────────────
vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) =>
    React.createElement('input', { ...props, 'data-testid': `input-${props.id || props.placeholder}` }),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) =>
    React.createElement('label', { htmlFor }, children),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'select' }, children),
  SelectContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('option', { value }, children),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  SelectValue: ({ placeholder }: { placeholder?: string }) => React.createElement('span', {}, placeholder),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant }: { children: React.ReactNode; onClick?: () => void; variant?: string }) =>
    React.createElement('button', { onClick, 'data-variant': variant }, children),
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: () => React.createElement('div', { 'data-testid': 'calendar' }),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  PopoverContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => '01/01/2000',
}));

import { InviteStepBasicInfo } from '@/components/onboarding/steps/InviteStepBasicInfo';

const createMockRegister = () => (name: string) => ({
  name,
  ref: vi.fn(),
  onChange: vi.fn(),
  onBlur: vi.fn(),
});

describe('InviteStepBasicInfo', () => {
  let queryClient: QueryClient;
  const mockWatch = vi.fn().mockReturnValue(undefined);
  const mockSetValue = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props = {}) =>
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
            React.createElement(InviteStepBasicInfo, {
              register: createMockRegister() as any,
              errors: {},
              watch: mockWatch as any,
              setValue: mockSetValue as any,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Full Name label', () => {
    renderComponent();
    expect(screen.getByText('Full Name')).toBeTruthy();
  });

  it('renders Email label', () => {
    renderComponent();
    expect(screen.getByText('Email')).toBeTruthy();
  });

  it('renders Phone label', () => {
    renderComponent();
    expect(screen.getByText('Phone')).toBeTruthy();
  });

  it('renders Date of Birth label', () => {
    renderComponent();
    expect(screen.getByText('Date of Birth')).toBeTruthy();
  });

  it('renders Gender label', () => {
    renderComponent();
    expect(screen.getByText('Gender')).toBeTruthy();
  });

  it('renders full name input with placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('John Doe')).toBeTruthy();
  });

  it('renders email input with placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('john.doe@school.com')).toBeTruthy();
  });

  it('renders phone input with placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('+254712345678')).toBeTruthy();
  });

  it('renders date picker button with "Pick a date" when no date selected', () => {
    renderComponent();
    expect(screen.getByText('Pick a date')).toBeTruthy();
  });

  it('shows full_name error message when provided', () => {
    const errors = { full_name: { message: 'Name is required', type: 'required' } };
    renderComponent({ errors });
    expect(screen.getByText('Name is required')).toBeTruthy();
  });

  it('shows email error message when provided', () => {
    const errors = { email: { message: 'Invalid email', type: 'pattern' } };
    renderComponent({ errors });
    expect(screen.getByText('Invalid email')).toBeTruthy();
  });

  it('shows formatted date when date is selected', () => {
    mockWatch.mockImplementation((field: string) => {
      if (field === 'date_of_birth') return new Date('2000-01-01');
      return undefined;
    });
    renderComponent();
    expect(screen.getByText('01/01/2000')).toBeTruthy();
  });
});
