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

import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbCurrentLink, BreadcrumbSeparator } from '@/components/ui/breadcrumb';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Breadcrumb', () => {
  it('renders Breadcrumb without crashing', () => {
    const { container } = wrap(<Breadcrumb><span>content</span></Breadcrumb>);
    expect(container).toBeTruthy();
  });

  it('renders BreadcrumbList without crashing', () => {
    const { container } = wrap(<BreadcrumbList><span>content</span></BreadcrumbList>);
    expect(container).toBeTruthy();
  });

  it('renders BreadcrumbItem without crashing', () => {
    const { container } = wrap(<BreadcrumbItem><span>content</span></BreadcrumbItem>);
    expect(container).toBeTruthy();
  });

  it('renders BreadcrumbLink without crashing', () => {
    const { container } = wrap(<BreadcrumbLink><span>content</span></BreadcrumbLink>);
    expect(container).toBeTruthy();
  });

  it('renders BreadcrumbPage without crashing', () => {
    const { container } = wrap(<BreadcrumbPage><span>content</span></BreadcrumbPage>);
    expect(container).toBeTruthy();
  });

  it('renders BreadcrumbCurrentLink without crashing', () => {
    const { container } = wrap(<BreadcrumbCurrentLink><span>content</span></BreadcrumbCurrentLink>);
    expect(container).toBeTruthy();
  });

  it('renders BreadcrumbSeparator without crashing', () => {
    const { container } = wrap(<BreadcrumbSeparator />);
    expect(container).toBeTruthy();
  });
});
