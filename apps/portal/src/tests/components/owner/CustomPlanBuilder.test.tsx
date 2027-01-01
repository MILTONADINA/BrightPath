import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));

vi.mock('@/components/owner/OwnerPlanConfigPanel', () => ({
  OwnerPlanConfigPanel: (props: any) => <div data-testid="OwnerPlanConfigPanel">
    <button onClick={() => props.setConfig({
      ...props.config,
      features: { messaging: true },
      institutionLevel: 'university',
      cadence: 'annual',
    })}>Choose priced plan</button>
    <button onClick={() => props.setConfig({ ...props.config, features: { messaging: true, maps: true } })}>Choose two</button>
    <button onClick={() => props.setConfig({ ...props.config, features: { gone: true } })}>Choose withdrawn</button>
  </div>
}));

vi.mock('@/components/owner/OwnerPlanPricingSummary', () => ({
  OwnerPlanPricingSummary: (props: any) => <div data-testid="OwnerPlanPricingSummary">
    {props.pricing.monthly}:{props.pricing.annual}:{props.currency}
    <button onClick={() => props.setPlanName('Kenya')}>Name</button>
    <button onClick={props.onSaveTemplate}>Save</button>
  </div>
}));

import { CustomPlanBuilder } from '@/components/owner/CustomPlanBuilder';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CustomPlanBuilder', () => {
  beforeEach(() => {
    qc.clear();
    vi.clearAllMocks();
    catalogue();
  });

  const kes = { key: 'messaging', name: 'Messaging', price_minor: '10000', currency: 'KES' };
  const catalogue = (features: unknown[] = [kes], parameters: unknown[] = []) =>
    api.get.mockImplementation((url: string) => Promise.resolve({ data: {
      '/feature-catalog': features,
      '/parameter-catalog': parameters,
      '/addon-catalog': [],
      '/pricing-rules': [
        { rule_type: 'institution_multiplier', config: { university: 1.2 } },
        { rule_type: 'annual_prepay', config: { discount_pct: 15 } },
      ],
    }[url] }));

  it('renders after every authoritative catalogue loads', async () => {
    const { container } = wrap(<CustomPlanBuilder />);
    expect(container).toBeTruthy();
    expect(await screen.findByTestId('OwnerPlanConfigPanel')).toBeTruthy();
  });

  it('uses live institution and annual rules in its displayed price', async () => {
    wrap(<CustomPlanBuilder />);
    fireEvent.click(await screen.findByText('Choose priced plan'));
    expect(screen.getByTestId('OwnerPlanPricingSummary').textContent).toContain('120.00:1224.00:KES');
  });

  const seats = (currency: string) => [{ id: 'p', key: 'max_seats', name: 'Seats', currency,
    pricing_tiers: [{ min: 1, max: 1000, price_per_unit: '2.00' }] }];

  it.each([
    ['two features', [kes, { key: 'maps', name: 'Maps', price_minor: '2000', currency: 'USD' }], []],
    ['a feature and its seats', [kes, { ...kes, key: 'maps' }], seats('USD')],
  ])('J111: %s priced in two currencies have no total and cannot be saved', async (_name, features, parameters) => {
    catalogue(features, parameters);
    wrap(<CustomPlanBuilder />);
    fireEvent.click(await screen.findByText('Choose two'));
    expect(screen.getByRole('alert').textContent).toContain('KES and USD');
    expect(screen.queryByTestId('OwnerPlanPricingSummary')).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('J111: adds seats of the same currency and saves integer minor units with it', async () => {
    api.post.mockResolvedValue({ data: {} });
    catalogue([kes], seats('KES'));
    wrap(<CustomPlanBuilder />);
    fireEvent.click(await screen.findByText('Choose priced plan'));
    // (100 + 500 seats x 2) x 1.2
    expect(screen.getByTestId('OwnerPlanPricingSummary').textContent).toContain('1320.00:13464.00:KES');
    fireEvent.click(screen.getByText('Name'));
    fireEvent.click(screen.getByText('Save'));
    await vi.waitFor(() => expect(api.post).toHaveBeenCalledWith('/plan-templates', expect.objectContaining({
      name: 'Kenya', features: { messaging: true }, currency: 'KES', pricing: { base_monthly_minor: '132000', base_annual_minor: '1346400' },
    })));
  });

  it('J111: a total in a currency without cents is a whole amount', async () => {
    catalogue([{ ...kes, price_minor: '1003', currency: 'UGX' }]);
    wrap(<CustomPlanBuilder />);
    fireEvent.click(await screen.findByText('Choose priced plan'));
    // 1003 x 1.2 = 1203.6; 1204 x 12 x 0.85 = 12280.8
    expect(screen.getByTestId('OwnerPlanPricingSummary').textContent).toContain('1204:12281:UGX');
  });

  it('J111: TND keeps its three decimals through the multiplier and into the saved plan', async () => {
    api.post.mockResolvedValue({ data: {} });
    api.get.mockImplementation((url: string) => Promise.resolve({ data: {
      '/feature-catalog': [{ ...kes, price_minor: '1500510', currency: 'TND' }],
      '/parameter-catalog': [], '/addon-catalog': [],
      '/pricing-rules': [{ rule_type: 'institution_multiplier', config: { university: 1.5 } }],
    }[url] }));
    wrap(<CustomPlanBuilder />);
    fireEvent.click(await screen.findByText('Choose priced plan'));
    expect(screen.getByTestId('OwnerPlanPricingSummary').textContent).toContain('2250.765:27009.180:TND');
    fireEvent.click(screen.getByText('Name'));
    fireEvent.click(screen.getByText('Save'));
    await vi.waitFor(() => expect(api.post).toHaveBeenCalledWith('/plan-templates', expect.objectContaining({
      currency: 'TND', pricing: { base_monthly_minor: '2250765', base_annual_minor: '27009180' },
    })));
  });

  it('J111: a feature that left the catalogue cannot stay in the plan', async () => {
    wrap(<CustomPlanBuilder />);
    fireEvent.click(await screen.findByText('Choose withdrawn'));
    expect(await screen.findByText('No price yet')).toBeTruthy();
  });

  it('blocks the builder and save surface when pricing rules reject', async () => {
    api.get.mockImplementation((url: string) => url === '/pricing-rules'
      ? Promise.reject(new Error('pricing offline'))
      : Promise.resolve({ data: [] }));
    wrap(<CustomPlanBuilder />);

    expect(await screen.findByText('Plan pricing is unavailable')).toBeTruthy();
    expect(screen.queryByTestId('OwnerPlanPricingSummary')).toBeNull();
  });
});
