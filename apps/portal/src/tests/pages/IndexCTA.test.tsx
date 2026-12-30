import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const cta = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => cta.navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import { IndexCTA } from '@/pages/IndexCTA';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('IndexCTA', () => {
  it('shows the call to action and sends Start Free Trial to school-admin signup', () => {
    cta.navigate.mockClear();
    const { getByRole, getByText } = wrap(<IndexCTA pricingRef={React.createRef<HTMLDivElement>()} />);
    expect(getByRole('heading', { level: 2, name: 'Ready to transform your school?' })).toBeInTheDocument();
    fireEvent.click(getByText('Start Free Trial'));
    expect(cta.navigate).toHaveBeenCalledWith('/school-admin/signup');
  });

  it('scrolls smoothly to the pricing section from View Pricing', () => {
    const pricing = document.createElement('div');
    const scrollIntoView = vi.fn();
    pricing.scrollIntoView = scrollIntoView;
    const { getByText } = wrap(<IndexCTA pricingRef={{ current: pricing }} />);
    fireEvent.click(getByText('View Pricing'));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
  });
});
