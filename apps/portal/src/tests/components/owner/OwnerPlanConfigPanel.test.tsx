import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, type, value, onChange, ...props }: any) => (
    <input data-testid={`input-${id || 'field'}`} id={id} type={type} value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      data-testid={`checkbox-${id || 'field'}`}
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select onChange={(e) => onValueChange?.(e.target.value)} defaultValue={value}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder}</span>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

import { OwnerPlanConfigPanel } from '@/components/owner/OwnerPlanConfigPanel';
import type { PlanConfig } from '@/components/owner/OwnerPlanConfigPanel';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultConfig: PlanConfig = {
  features: { attendance: true, grades: false },
  parameters: { max_students: 500, max_staff: 50 },
  addons: [],
  cadence: 'monthly',
  institutionLevel: 'primary',
  numSchools: 1,
};

const sampleFeatures = [
  { key: 'attendance', name: 'Attendance Tracking', price_minor: '0', currency: 'KES' },
  { key: 'grades', name: 'Grade Management', price_minor: '500050', currency: 'KES' },
];

const sampleParameters = [
  { id: 'p1', key: 'max_students', name: 'Max Students', description: 'Maximum students allowed', unit: 'students', currency: null },
  { id: 'p2', key: 'max_staff', name: 'Max Staff', description: 'Maximum staff members allowed', unit: 'staff', currency: 'USD', pricing_tiers: [] },
];

const sampleAddons = [
  { id: 'a1', key: 'sms_gateway', name: 'SMS Gateway', description: 'Send SMS notifications', price: '2000.00', currency: 'KES' },
];

describe('OwnerPlanConfigPanel', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('toggling the SMS Gateway add-on calls setConfig with that add-on appended and the rest unchanged', () => {
    const setConfig = vi.fn();
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={setConfig}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByText('SMS Gateway')).toBeTruthy();
    expect(screen.getByText('+KSh 2,000')).toBeTruthy();
    fireEvent.click(screen.getByTestId('checkbox-sms_gateway'));
    expect(setConfig).toHaveBeenCalledTimes(1);
    expect(setConfig).toHaveBeenCalledWith({ ...defaultConfig, addons: ['sms_gateway'] });
  });

  it('reads each price by its own currency exponent and never guesses one', () => {
    const feature = (key: string, price_minor: string, currency: string) => ({ key, name: key, price_minor, currency });
    wrap(<OwnerPlanConfigPanel config={defaultConfig} setConfig={vi.fn()} parameters={sampleParameters} addons={[{ ...sampleAddons[0], currency: null }]}
      features={[
        feature('kes', '150050', 'KES'), feature('ugx', '5000', 'UGX'), feature('mga', '700000', 'MGA'),
        feature('tnd', '1500500', 'TND'), feature('free', '0', 'KES'), feature('unknown', '100', 'QQQ'),
      ]} />);
    const label = (key: string) => screen.getAllByTestId('label').find((item) => item.getAttribute('for') === key)?.textContent?.replace(/\s/g, ' ');
    expect(label('kes')).toBe('kes+KSh 1,500.5');
    expect(label('ugx')).toBe('ugx+USh 5,000');
    expect(label('mga')).toMatch(/7,000$/);
    expect(label('tnd')).toMatch(/1,500\.5$/);
    expect(label('free')).toBe('free');
    expect(label('unknown')).toBe('unknownNo price yet');
    expect((screen.getByTestId('checkbox-unknown') as HTMLInputElement).disabled).toBe(true);
    // An add-on without a currency cannot be sold.
    expect((screen.getByTestId('checkbox-sms_gateway') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText(/priced in USD/)).toBeTruthy();
  });

  it('shows Features section title', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByText('Features')).toBeTruthy();
  });

  it('shows Capacity Parameters section title', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByText('Capacity Parameters')).toBeTruthy();
  });

  it('shows Add-ons section title', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByText('Add-ons')).toBeTruthy();
  });

  it('shows Business Rules section title', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByText('Business Rules')).toBeTruthy();
  });

  it('renders feature checkboxes', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByTestId('checkbox-attendance')).toBeTruthy();
  });

  it('renders feature names', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByText('Attendance Tracking')).toBeTruthy();
    expect(screen.getByText('Grade Management')).toBeTruthy();
  });

  it('shows the price badge of a priced feature', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByText('+KSh 5,000.5')).toBeTruthy();
  });

  it('renders parameter inputs', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByTestId('input-max_students')).toBeTruthy();
  });

  it('renders addon checkboxes', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByTestId('checkbox-sms_gateway')).toBeTruthy();
  });

  it('calls setConfig when feature checkbox is toggled', () => {
    const setConfig = vi.fn();
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={setConfig}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    fireEvent.click(screen.getByTestId('checkbox-attendance'));
    expect(setConfig).toHaveBeenCalled();
  });

  it('shows multi-school discount note when numSchools > 1', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={{ ...defaultConfig, numSchools: 3 }}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );
    expect(screen.getByText('Multi-school discount applied')).toBeTruthy();
  });

  it('with undefined catalogues keeps the section titles but lists no feature, parameter or add-on controls', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={undefined}
        parameters={undefined}
        addons={undefined}
      />
    );
    expect(screen.getByText('Features')).toBeTruthy();
    expect(screen.getByText('Capacity Parameters')).toBeTruthy();
    expect(screen.getByText('Add-ons')).toBeTruthy();
    expect(screen.queryByTestId('checkbox-attendance')).toBeNull();
    expect(screen.queryByTestId('checkbox-sms_gateway')).toBeNull();
    expect(screen.queryByTestId('input-max_students')).toBeNull();
  });

  it('labels cadence and institution choices with the live pricing rules', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
        pricingRules={[
          { rule_type: 'annual_prepay', config: { discount_pct: 9 } },
          { rule_type: 'institution_multiplier', config: { university: 1.37 } },
        ]}
      />
    );

    expect(screen.getByText('Annual (9% discount)')).toBeTruthy();
    expect(screen.getByText('University (x1.37)')).toBeTruthy();
    expect(screen.queryByText('Annual (15% discount)')).toBeNull();
  });

  it('does not invent rates when no pricing rule supplies them', () => {
    wrap(
      <OwnerPlanConfigPanel
        config={defaultConfig}
        setConfig={vi.fn()}
        features={sampleFeatures}
        parameters={sampleParameters}
        addons={sampleAddons}
      />
    );

    expect(screen.getByText('Annual')).toBeTruthy();
    expect(screen.getByText('University')).toBeTruthy();
    expect(screen.queryByText(/15% discount/)).toBeNull();
    expect(screen.queryByText(/x1\.20/)).toBeNull();
  });
});
