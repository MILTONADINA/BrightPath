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
  </div>
}));

vi.mock('@/components/owner/OwnerPlanPricingSummary', () => ({
  OwnerPlanPricingSummary: (props: any) => <div data-testid="OwnerPlanPricingSummary">
    {props.pricing.monthly}:{props.pricing.annual}
  </div>
}));

import { CustomPlanBuilder } from '@/components/owner/CustomPlanBuilder';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CustomPlanBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url: string) => Promise.resolve({ data: {
      '/feature-catalog': [{ key: 'messaging', base_price: 100 }],
      '/parameter-catalog': [],
      '/addon-catalog': [],
      '/pricing-rules': [
        { rule_type: 'institution_multiplier', config: { university: 1.2 } },
        { rule_type: 'annual_prepay', config: { discount_pct: 15 } },
      ],
    }[url] }));
  });

  it('renders after every authoritative catalogue loads', async () => {
    const { container } = wrap(<CustomPlanBuilder />);
    expect(container).toBeTruthy();
    expect(await screen.findByTestId('OwnerPlanConfigPanel')).toBeTruthy();
  });

  it('uses live institution and annual rules in its displayed price', async () => {
    wrap(<CustomPlanBuilder />);
    fireEvent.click(await screen.findByText('Choose priced plan'));
    expect(screen.getByTestId('OwnerPlanPricingSummary').textContent).toBe('120.00:1224.00');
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
