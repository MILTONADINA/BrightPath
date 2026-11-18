import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/ui/breadcrumb', () => ({
  Breadcrumb: ({ children, ...props }: any) => <div data-testid="breadcrumb" {...props}>{children}</div>,
  BreadcrumbItem: ({ children, ...props }: any) => <div data-testid="breadcrumbitem" {...props}>{children}</div>,
  BreadcrumbLink: ({ children, ...props }: any) => <div data-testid="breadcrumblink" {...props}>{children}</div>,
  BreadcrumbList: ({ children, ...props }: any) => <div data-testid="breadcrumblist" {...props}>{children}</div>,
  BreadcrumbPage: ({ children, ...props }: any) => <div data-testid="breadcrumbpage" {...props}>{children}</div>,
  BreadcrumbSeparator: ({ children, ...props }: any) => <div data-testid="breadcrumbseparator" {...props}>{children}</div>
}));

import { PageHeader } from '@/components/shared/PageHeader';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PageHeader', () => {
  it('renders PageHeader without crashing', () => {
    const { container } = wrap(<PageHeader title="Title" />);
    expect(container).toBeTruthy();
  });
});
