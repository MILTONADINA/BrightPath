import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/pricing/CustomPlanBuilder', () => ({ CustomPlanBuilder: () => <div>CustomPlanBuilder</div> }));
vi.mock('@/lib/pricing/constants', () => ({
  STANDALONE_BASE_PRICES: { free: '0.00', basic: '2000.00', premium: '5000.00' },
}));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/card', () => ({ Card: ({ children, ...props }: any) => <div {...props}>{children}</div> }));
vi.mock('@/components/ui/accordion', () => ({
  Accordion: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  AccordionContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  AccordionItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  AccordionTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CollapsibleContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CollapsibleTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@mui/material/CircularProgress', () => ({ default: (props: any) => <span {...props} /> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/ExpandMore', () => ({ default: (props: any) => <svg {...props} /> }));

import { IndexPricing } from '@/pages/IndexPricing';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseProps = {
  pricingRef: React.createRef<HTMLDivElement>(),
  user: null,
  pricingLoading: false,
  standalonePlans: [],
  groupPlans: [],
  groupPricing: {},
  expandedPlan: null,
  setExpandedPlan: vi.fn(),
  openAccordionValue: undefined,
  setOpenAccordionValue: vi.fn(),
};

describe('IndexPricing', () => {
  it('shows the pricing heading and both plan sections once loaded', () => {
    const { getByRole, getByText } = wrap(<IndexPricing {...baseProps} />);
    expect(getByRole('heading', { level: 2, name: 'Pricing' })).toBeTruthy();
    expect(getByText('Standalone School Plans')).toBeTruthy();
    expect(getByText('Group & Network Plans')).toBeTruthy();
  });

  it('shows only the loading indicator instead of the plan sections while pricing loads', () => {
    const { queryByText } = wrap(<IndexPricing {...baseProps} pricingLoading={true} />);
    expect(queryByText('Standalone School Plans')).toBeNull();
    expect(queryByText('Group & Network Plans')).toBeNull();
  });

  it('renders each plan in both catalogues and asks unpriced group plans to contact sales', () => {
    const plans = [{ id: 'p1', name: 'Basic', features: { attendance: true, grades: true } }];
    const { getAllByRole, getByText } = wrap(<IndexPricing {...baseProps} standalonePlans={plans} groupPlans={plans} />);
    const headings = getAllByRole('heading', { level: 4, name: 'Basic' });
    expect(headings).toHaveLength(2);
    expect(headings[0].nextElementSibling).toHaveTextContent('$ 2,000/month');
    expect(headings[1].nextElementSibling).toHaveTextContent(/^Contact Sales$/);
    expect(getByText('$ 2,000')).toBeTruthy();
  });

  it('labels the canonical plan catalogue in USD', () => {
    const plans = [{ id: 'p1', name: 'Basic', features: {} }];
    const { getByText, queryByText } = wrap(
      <IndexPricing {...baseProps} standalonePlans={plans} />
    );
    expect(getByText('$ 2,000')).toBeTruthy();
    expect(queryByText(/KES 2,000/)).toBeNull();
  });
});
