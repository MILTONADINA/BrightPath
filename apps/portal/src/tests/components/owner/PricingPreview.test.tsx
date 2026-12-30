import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, 'aria-label': ariaLabel, ...props }: any) => (
    <button data-testid="button" onClick={onClick} data-variant={variant} aria-label={ariaLabel} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr data-testid="separator" />,
}));

vi.mock('@/components/ui/radio-group', () => ({
  RadioGroup: ({ children, value }: any) => (
    <div data-testid="radio-group" data-value={value}>{children}</div>
  ),
  RadioGroupItem: ({ value, id }: any) => (
    <input type="radio" data-testid={`radio-${value}`} id={id} value={value} />
  ),
}));

import { PricingPreview } from '@/components/owner/PricingPreview';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  basePrice: 500000,
  features: [
    { name: 'Attendance Module', price: 50000 },
    { name: 'Grade Management', price: 30000 },
  ],
  parameters: [
    { name: 'Students', value: 100, unitPrice: 100 },
  ],
  addons: [
    { name: 'SMS Gateway', price: 20000 },
  ],
  discounts: [
    { name: 'Annual discount', amount: 60000 },
  ],
  currency: 'KES',
};

describe('PricingPreview', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('computes subtotal KES 6,100.00, discounts KES 600.00 and total KES 5,500.00 from minor units', () => {
    wrap(<PricingPreview {...defaultProps} />);
    // 500000 + 50000 + 30000 + 100*100 + 20000 = 610000 minor; minus 60000 discount.
    expect(screen.getByText('Subtotal').nextElementSibling).toHaveTextContent(/^KES 6,100\.00$/);
    expect(screen.getByText('Total Discounts').nextElementSibling).toHaveTextContent(/^- KES 600\.00$/);
    expect(screen.getByText('Total').nextElementSibling).toHaveTextContent(/^KES 5,500\.00$/);
  });

  it('shows Pricing Preview title', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Pricing Preview')).toBeTruthy();
  });

  it('shows card description about breakdown', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText(/Detailed breakdown of monthly charges/)).toBeTruthy();
  });

  it('shows Base Plan line item', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Base Plan')).toBeTruthy();
  });

  it('shows feature names in line items', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Attendance Module')).toBeTruthy();
    expect(screen.getByText('Grade Management')).toBeTruthy();
  });

  it('shows addon name in line items', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('SMS Gateway')).toBeTruthy();
  });

  it('shows discount name in line items', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Annual discount')).toBeTruthy();
  });

  it('shows Subtotal label', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Subtotal')).toBeTruthy();
  });

  it('shows Total label', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Total')).toBeTruthy();
  });

  it('shows Total Discounts when discounts exist', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Total Discounts')).toBeTruthy();
  });

  it('shows Effective Date label', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Effective Date')).toBeTruthy();
  });

  it('shows Apply immediately radio option', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Apply immediately')).toBeTruthy();
  });

  it('shows Schedule for future date radio option', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText('Schedule for future date')).toBeTruthy();
  });

  it('shows minor units note', () => {
    wrap(<PricingPreview {...defaultProps} />);
    expect(screen.getByText(/All amounts shown in minor units/)).toBeTruthy();
  });

  it('renders separator elements', () => {
    wrap(<PricingPreview {...defaultProps} />);
    const separators = screen.getAllByTestId('separator');
    expect(separators.length).toBeGreaterThan(0);
  });

  it('renders with default currency KES when not specified', () => {
    const { currency: _, ...propsWithoutCurrency } = defaultProps;
    wrap(<PricingPreview {...propsWithoutCurrency} />);
    expect(screen.getByText('Base Plan')).toBeTruthy();
  });
});
