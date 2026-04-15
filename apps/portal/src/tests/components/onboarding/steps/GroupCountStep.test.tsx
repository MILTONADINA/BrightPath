import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/constants/countries', () => ({
  AFRICAN_CURRENCIES: [
    { code: 'KES', name: 'Kenyan Shilling' },
    { code: 'UGX', name: 'Ugandan Shilling' },
    { code: 'NGN', name: 'Nigerian Naira' },
  ],
  ALL_AFRICAN_COUNTRIES: [
    { code: 'KE', name: 'Kenya' },
    { code: 'UG', name: 'Uganda' },
  ],
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <h2 data-testid="card-title">{children}</h2>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, variant }: { children: React.ReactNode; onClick?: () => void; type?: 'submit' | 'button' | 'reset'; variant?: string }) => (
    <button type={type || 'button'} onClick={onClick} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input data-testid="number-input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => (
    <label htmlFor={htmlFor}>{children}</label>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: { children: React.ReactNode; value: string; onValueChange: (v: string) => void }) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => (
    <button data-testid="select-trigger">{children}</button>
  ),
  SelectValue: () => <span data-testid="select-value" />,
  SelectContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="select-content">{children}</div>
  ),
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <div data-testid={`select-item-${value}`} data-value={value}>{children}</div>
  ),
}));

import { GroupCountStep } from '@/components/onboarding/steps/GroupCountStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// Minimal register return that satisfies the component's usage
const mockRegister = {
  name: 'numberOfSchools' as const,
  ref: vi.fn(),
  onChange: vi.fn(),
  onBlur: vi.fn(),
};

const defaultProps = {
  numberOfSchoolsRegister: mockRegister,
  currency: 'KES',
  defaultCurrency: 'KES',
  errors: {},
  onCurrencyChange: vi.fn(),
  onContinue: vi.fn(),
  onSkip: vi.fn(),
};

describe('GroupCountStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<GroupCountStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Configure Your School Group title', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByText('Configure Your School Group')).toBeTruthy();
  });

  it('shows description text', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByText(/Let's set up your group of schools/)).toBeTruthy();
  });

  it('shows Number of schools label', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByText(/Number of schools in your group/)).toBeTruthy();
  });

  it('renders number input for schools', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByTestId('number-input')).toBeTruthy();
  });

  it('shows Payment currency label', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByText('Payment currency *')).toBeTruthy();
  });

  it('renders currency Select', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('shows KES currency option', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByTestId('select-item-KES')).toBeTruthy();
  });

  it('shows UGX currency option', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByTestId('select-item-UGX')).toBeTruthy();
  });

  it('shows default currency info text', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByText(/Default: KES/)).toBeTruthy();
  });

  it('shows info about next step details', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByText(/details for each school in the next step/)).toBeTruthy();
  });

  it('shows Continue to School Details button', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByText(/Continue to School Details/)).toBeTruthy();
  });

  it('calls onContinue when Continue button is clicked', () => {
    const onContinue = vi.fn();
    wrap(<GroupCountStep {...defaultProps} onContinue={onContinue} />);
    fireEvent.click(screen.getByText(/Continue to School Details/));
    expect(onContinue).toHaveBeenCalled();
  });

  it('shows Skip for Now button when onSkip is provided', () => {
    wrap(<GroupCountStep {...defaultProps} />);
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('calls onSkip when Skip for Now is clicked', () => {
    const onSkip = vi.fn();
    wrap(<GroupCountStep {...defaultProps} onSkip={onSkip} />);
    fireEvent.click(screen.getByText('Skip for Now'));
    expect(onSkip).toHaveBeenCalledWith('Will configure schools later');
  });

  it('does not show Skip button when onSkip is undefined', () => {
    const { onSkip: _, ...propsWithoutSkip } = defaultProps;
    wrap(<GroupCountStep {...propsWithoutSkip} />);
    expect(screen.queryByText('Skip for Now')).toBeNull();
  });

  it('shows numberOfSchools error when provided', () => {
    wrap(
      <GroupCountStep
        {...defaultProps}
        errors={{ numberOfSchools: { message: 'Must have at least 1 school', type: 'min' } }}
      />
    );
    expect(screen.getByText('Must have at least 1 school')).toBeTruthy();
  });
});
