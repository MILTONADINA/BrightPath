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
  it('renders the title as the page h1 with no breadcrumb trail, description or actions by default', () => {
    const { getByRole, queryByTestId } = wrap(<PageHeader title="Title" />);
    expect(getByRole('heading', { level: 1, name: 'Title' })).toBeInTheDocument();
    expect(queryByTestId('breadcrumb')).toBeNull();
  });

  it('renders the description, actions and a breadcrumb trail linking home and to linked crumbs', () => {
    const { getByText, getByRole, getByTestId } = wrap(
      <PageHeader
        title="Fees"
        description="Manage school fees"
        breadcrumbs={[{ label: 'Finance', href: '/finance' }, { label: 'Fees' }]}
        actions={<button>New invoice</button>}
      />
    );
    expect(getByText('Manage school fees')).toBeInTheDocument();
    expect(getByRole('button', { name: 'New invoice' })).toBeInTheDocument();
    expect(getByRole('link', { name: 'Finance' })).toHaveAttribute('href', '/finance');
    expect(getByTestId('breadcrumbpage')).toHaveTextContent('Fees');
    const hrefs = Array.from(getByTestId('breadcrumb').querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['/dashboard', '/finance']);
  });
});
