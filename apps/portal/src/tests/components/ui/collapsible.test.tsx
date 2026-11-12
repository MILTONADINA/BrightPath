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

import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Collapsible', () => {
  it('renders Collapsible without crashing', () => {
    const { container } = wrap(<Collapsible><span>content</span></Collapsible>);
    expect(container).toBeTruthy();
  });

  it('renders CollapsibleTrigger without crashing', () => {
    const { container } = wrap(<CollapsibleTrigger><span>content</span></CollapsibleTrigger>);
    expect(container).toBeTruthy();
  });

  it('renders CollapsibleContent without crashing', () => {
    const { container } = wrap(<CollapsibleContent><span>content</span></CollapsibleContent>);
    expect(container).toBeTruthy();
  });
});
