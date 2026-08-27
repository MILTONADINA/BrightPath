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

vi.mock('@/lib/pricing/constants', () => ({
  COUNTRIES: [
    { code: 'KE', name: 'Kenya', currency: 'KES' },
    { code: 'UG', name: 'Uganda', currency: 'UGX' },
  ],
  SCHOOL_LEVELS: [
    { value: 'primary', label: 'Primary' },
    { value: 'secondary', label: 'Secondary' },
    { value: 'university', label: 'University' },
  ],
  STANDALONE_FEATURE_PRICING: {
    advanced_analytics: { name: 'Advanced Analytics', price: '5000.00', included: false },
    mobile_money: { name: 'Mobile Money Integration', price: '3000.00', included: false },
  },
  GROUP_FEATURE_PRICING: {
    advanced_analytics: { name: 'Advanced Analytics', price: '15000.00', included: false },
    mobile_money: { name: 'Mobile Money Integration', price: '9000.00', included: false },
  },
  STANDALONE_PRICING: {
    seats: { name: 'Student Capacity', basePrice: '10000.00', pricePerUnit: '15.00', unit: 'students', min: 100, max: 10000, step: 50 },
    storage: { name: 'Storage', basePrice: '2000.00', pricePerUnit: '500.00', unit: 'GB', min: 10, max: 1000, step: 10 },
    schools: { name: 'Schools', basePrice: '0.00', pricePerUnit: '0.00', unit: 'schools', min: 1, max: 100, step: 1 },
  },
  GROUP_PRICING: {
    seats: { name: 'Student Capacity', basePrice: '10000.00', pricePerUnit: '15.00', unit: 'students', min: 100, max: 10000, step: 50 },
    storage: { name: 'Storage', basePrice: '2000.00', pricePerUnit: '500.00', unit: 'GB', min: 10, max: 1000, step: 10 },
    schools: { name: 'Schools', basePrice: '0.00', pricePerUnit: '0.00', unit: 'schools', min: 2, max: 100, step: 1 },
  },
  STANDALONE_BASE_PRICES: { basic: '30000.00', pro: '50000.00', enterprise: '90000.00' },
  GROUP_BASE_PRICES: { basic: '90000.00', pro: '150000.00', enterprise: '250000.00' },
  INSTITUTION_LEVEL_MULTIPLIERS: { primary: '0.9', secondary: '1.0', university: '1.2', tvet: '1.1' },
  PRICING_VALIDATION: { minPriceStandalone: '5000.00', minPriceGroup: '20000.00', maxDiscountPercent: '20' },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input type="checkbox" id={id} checked={checked || false}
      onChange={() => onCheckedChange?.()} data-testid={`checkbox-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, min, max, step, ...props }: any) => (
    <input id={id} value={value ?? ''} onChange={onChange} type={type}
      min={min} max={max} step={step} data-testid={`input-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/radio-group', () => ({
  RadioGroup: ({ children, value, onValueChange, ...props }: any) => (
    <div data-testid="plan-type-radio-group" data-value={value} {...props}>
      {React.Children.map(children, (child: any) =>
        child ? React.cloneElement(child, { 'data-group-change': String(onValueChange) }) : child
      )}
    </div>
  ),
  RadioGroupItem: ({ value, id, ...props }: any) => (
    <input type="radio" value={value} id={id} data-testid={`radio-item-${value}`} readOnly {...props} />
  ),
}));

vi.mock('./PlanPriceSummary', () => ({
  PlanPriceSummary: ({ price, currency, onContinue }: any) => (
    <div data-testid="plan-price-summary">
      <span>{currency} {price?.monthly}</span>
      <button onClick={onContinue}>Continue to Sign Up</button>
    </div>
  ),
}));

vi.mock('@/components/pricing/PlanPriceSummary', () => ({
  PlanPriceSummary: ({ price, currency, onContinue }: any) => (
    <div data-testid="plan-price-summary">
      <span>{currency} {price?.monthly}</span>
      <button onClick={onContinue}>Continue to Sign Up</button>
    </div>
  ),
}));

import { CustomPlanBuilder } from '@/components/pricing/CustomPlanBuilder';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CustomPlanBuilder', () => {
  it('renders without crashing', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByTestId('plan-type-radio-group')).toBeTruthy();
  });

  it('shows Plan Type section', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText('Plan Type')).toBeTruthy();
  });

  it('renders standalone radio option', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByTestId('radio-item-standalone')).toBeTruthy();
  });

  it('renders group radio option', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByTestId('radio-item-group')).toBeTruthy();
  });

  it('shows Standalone School label', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText(/Standalone School/)).toBeTruthy();
  });

  it('shows Group/Network label', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText(/Group\/Network/)).toBeTruthy();
  });

  it('shows Select Features section', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText('Select Features')).toBeTruthy();
  });

  it('shows feature checkboxes', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByTestId('checkbox-advanced_analytics')).toBeTruthy();
    expect(screen.getByTestId('checkbox-mobile_money')).toBeTruthy();
  });

  it('shows feature names', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText('Advanced Analytics')).toBeTruthy();
    expect(screen.getByText('Mobile Money Integration')).toBeTruthy();
  });

  it('shows Capacity Limits section', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText('Capacity Limits')).toBeTruthy();
  });

  it('shows Organization Details section', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText('Organization Details')).toBeTruthy();
  });

  it('shows country select', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByLabelText('Country')).toBeTruthy();
  });

  it('renders Kenya option in country select', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText('Kenya (KES)')).toBeTruthy();
  });

  it('shows school level select', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByLabelText('School Level')).toBeTruthy();
  });

  it('renders the price summary component', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByTestId('plan-price-summary')).toBeTruthy();
  });

  it('shows Continue to Sign Up button in summary', () => {
    wrap(<CustomPlanBuilder />);
    expect(screen.getByText('Continue to Sign Up')).toBeTruthy();
  });

  it('defaults to standalone plan type', () => {
    wrap(<CustomPlanBuilder />);
    const radioGroup = screen.getByTestId('plan-type-radio-group');
    expect(radioGroup.getAttribute('data-value')).toBe('standalone');
  });
});
