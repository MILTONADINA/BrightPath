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

import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Popover', () => {
  it('renders Popover without crashing', () => {
    const { container } = wrap(<Popover><span>content</span></Popover>);
    expect(container).toBeTruthy();
  });

  it('renders PopoverTrigger without crashing', () => {
    const { container } = wrap(<PopoverTrigger><span>content</span></PopoverTrigger>);
    expect(container).toBeTruthy();
  });

  it('renders PopoverContent without crashing', () => {
    const { container } = wrap(<PopoverContent><span>content</span></PopoverContent>);
    expect(container).toBeTruthy();
  });
});
