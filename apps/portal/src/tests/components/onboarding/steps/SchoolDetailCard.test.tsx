/**
 * Tests for SchoolDetailCard component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── Constants mocks ───────────────────────────────────────────────────────────
vi.mock('@/lib/constants/institution-levels', () => ({
  INSTITUTION_LEVELS: [
    { value: 'primary', label: 'Primary School' },
    { value: 'secondary', label: 'Secondary School' },
    { value: 'university', label: 'University' },
  ],
}));

vi.mock('@/lib/constants/countries', () => ({
  ALL_AFRICAN_COUNTRIES: [
    { code: 'KE', name: 'Kenya' },
    { code: 'NG', name: 'Nigeria' },
    { code: 'ZA', name: 'South Africa' },
  ],
}));

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) =>
    React.createElement('input', { ...props }),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) =>
    React.createElement('label', { htmlFor }, children),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'select' }, children),
  SelectContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('option', { value }, children),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  SelectValue: () => React.createElement('span', {}),
}));

import { SchoolDetailCard } from '@/components/onboarding/steps/SchoolDetailCard';

const createMockRegister = () => (name: string) => ({
  name,
  ref: vi.fn(),
  onChange: vi.fn(),
  onBlur: vi.fn(),
});

const mockWatch = vi.fn().mockReturnValue('');
const mockSetValue = vi.fn();

describe('SchoolDetailCard', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (index = 0, errors = {}) =>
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
            React.createElement(SchoolDetailCard, {
              index,
              fieldId: `school-${index}`,
              register: createMockRegister() as any,
              watch: mockWatch as any,
              setValue: mockSetValue as any,
              errors,
            }),
          ),
        ),
      ),
    );

  it('renders School 1 title for index 0', () => {
    renderComponent(0);
    expect(screen.getByText('School 1')).toBeTruthy();
  });

  it('renders School 2 title for index 1', () => {
    renderComponent(1);
    expect(screen.getByText('School 2')).toBeTruthy();
  });

  it('renders School name label', () => {
    renderComponent();
    expect(screen.getByText('School name *')).toBeTruthy();
  });

  it('renders Institution level label', () => {
    renderComponent();
    expect(screen.getByText('Institution level *')).toBeTruthy();
  });

  it('renders Country label', () => {
    renderComponent();
    expect(screen.getByText('Country *')).toBeTruthy();
  });

  it('renders Principal name label', () => {
    renderComponent();
    expect(screen.getByText('Principal name *')).toBeTruthy();
  });

  it('renders Principal email label', () => {
    renderComponent();
    expect(screen.getByText('Principal email *')).toBeTruthy();
  });

  it('renders Principal phone label', () => {
    renderComponent();
    expect(screen.getByText('Principal phone *')).toBeTruthy();
  });

  it('renders school name placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('e.g., Greenwood Secondary School')).toBeTruthy();
  });

  it('renders principal name placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('e.g., John Kamau')).toBeTruthy();
  });

  it('renders principal email placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('principal@school.com')).toBeTruthy();
  });

  it('renders principal phone placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('+254712345678')).toBeTruthy();
  });

  it('renders institution level options', () => {
    renderComponent();
    expect(screen.getByText('Primary School')).toBeTruthy();
    expect(screen.getByText('Secondary School')).toBeTruthy();
    expect(screen.getByText('University')).toBeTruthy();
  });

  it('renders country options', () => {
    renderComponent();
    expect(screen.getByText('Kenya')).toBeTruthy();
    expect(screen.getByText('Nigeria')).toBeTruthy();
    expect(screen.getByText('South Africa')).toBeTruthy();
  });

  it('renders card with border', () => {
    renderComponent();
    expect(screen.getByTestId('card')).toBeTruthy();
  });
});
