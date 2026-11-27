import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/pricing/PlanPricingLogic', () => ({
  calculatePrice: vi.fn(),
  getPriceValidation: vi.fn(),
  getPricing: vi.fn(),
  getFeaturePricing: vi.fn(),
  getCurrency: vi.fn(),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => (
    <div data-testid="alert" data-variant={variant} {...props}>{children}</div>
  ),
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

import { PlanPriceSummary } from '@/components/pricing/PlanPriceSummary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultPrice = {
  monthly: '15000.00',
  annual: '162000.00',
  breakdown: {
    featureCost: '5000.00',
    capacityCost: '10000.00',
    levelMultiplier: '1.0',
    subtotal: '15000.00',
    annualDiscount: '10',
  },
};

const validValidation = { valid: true, issues: [] };
const invalidValidation = { valid: false, issues: ['Price is below minimum', 'Too cheap'] };

const mockFeaturePricingFn = () => ({
  advanced_analytics: { name: 'Advanced Analytics', price: '5000.00' },
  mobile_money: { name: 'Mobile Money Integration', price: '3000.00' },
});

const defaultProps = {
  price: defaultPrice,
  priceValidation: validValidation,
  currency: 'KES',
  orgLevel: 'secondary',
  features: {},
  getFeaturePricing: mockFeaturePricingFn,
  onContinue: vi.fn(),
};

describe('PlanPriceSummary', () => {
  it('renders the price summary card', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Estimated Monthly Cost heading', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText('Estimated Monthly Cost')).toBeTruthy();
  });

  it('shows monthly price', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    // price appears in multiple Box elements; just confirm at least one contains the value
    const elements = screen.getAllByText((content) => content.includes('15,000') || content.includes('15000'));
    expect(elements.length).toBeGreaterThanOrEqual(1);
  });

  it('shows per month label', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText('per month')).toBeTruthy();
  });

  it('shows Annual Billing section', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText(/Annual Billing/)).toBeTruthy();
  });

  it('shows annual price', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText((content) => content.includes('162,000') || content.includes('162000'))).toBeTruthy();
  });

  it('shows Price Breakdown heading', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText('Price Breakdown:')).toBeTruthy();
  });

  it('shows Features row in breakdown', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText('Features:')).toBeTruthy();
  });

  it('shows Capacity row in breakdown', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText('Capacity:')).toBeTruthy();
  });

  it('shows level multiplier in breakdown', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText(/Secondary Level/i)).toBeTruthy();
  });

  it('shows Selected Features heading', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText('Selected Features:')).toBeTruthy();
  });

  it('shows no features message when none selected', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText('No additional features selected')).toBeTruthy();
  });

  it('shows selected feature names when features enabled', () => {
    wrap(<PlanPriceSummary {...defaultProps} features={{ advanced_analytics: true }} />);
    expect(screen.getByText('Advanced Analytics')).toBeTruthy();
  });

  it('renders Continue to Sign Up button', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.getByText('Continue to Sign Up')).toBeTruthy();
  });

  it('enables continue button when validation is valid', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    const btn = screen.getByText('Continue to Sign Up');
    expect(btn).toHaveProperty('disabled', false);
  });

  it('disables continue button when validation invalid', () => {
    wrap(<PlanPriceSummary {...defaultProps} priceValidation={invalidValidation} />);
    const btn = screen.getByText('Continue to Sign Up');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('shows validation alert when issues exist', () => {
    wrap(<PlanPriceSummary {...defaultProps} priceValidation={invalidValidation} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows validation issues', () => {
    wrap(<PlanPriceSummary {...defaultProps} priceValidation={invalidValidation} />);
    expect(screen.getByText('Price is below minimum')).toBeTruthy();
    expect(screen.getByText('Too cheap')).toBeTruthy();
  });

  it('does not show alert when valid', () => {
    wrap(<PlanPriceSummary {...defaultProps} />);
    expect(screen.queryByTestId('alert')).toBeNull();
  });

  it('calls onContinue when button clicked', () => {
    const onContinue = vi.fn();
    wrap(<PlanPriceSummary {...defaultProps} onContinue={onContinue} />);
    screen.getByText('Continue to Sign Up').click();
    expect(onContinue).toHaveBeenCalled();
  });

  it('shows adjustment note when validation invalid', () => {
    wrap(<PlanPriceSummary {...defaultProps} priceValidation={invalidValidation} />);
    expect(screen.getByText(/adjust your plan configuration/)).toBeTruthy();
  });
});
