import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const api = vi.hoisted(() => ({
  tenant: vi.fn(),
  principal: vi.fn(),
  search: { value: '' },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ id: 'tenant-1' }),
    useSearchParams: () => [new URLSearchParams(api.search.value), vi.fn()],
    useNavigate: () => vi.fn(),
  };
});

vi.mock('@/lib/api/platform', () => ({
  fetchTenantById: () => api.tenant(),
  fetchTenantPrincipalUser: () => api.principal(),
  platformSuspendTenant: vi.fn(),
  platformActivateTenant: vi.fn(),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error }: { error: Error }) => <div data-testid="errorstate">{error.message}</div>,
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardDescription: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardTitle: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
}));
vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
}));
vi.mock('@/components/platform/ImpersonateUserDialog', () => ({
  ImpersonateUserDialog: () => <div data-testid="impersonate-dialog" />,
}));

import TenantDetailPage from '@/pages/platform/TenantDetailPage';

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><TenantDetailPage /></MemoryRouter>
  </QueryClientProvider>,
);

describe('TenantDetailPage', () => {
  beforeEach(() => {
    api.search.value = '';
    api.tenant.mockResolvedValue({ id: 'tenant-1', name: 'Bright School', status: 'active', plan: 'Pro' });
    api.principal.mockResolvedValue({ id: 'principal-1', full_name: 'Ada Principal' });
  });

  it('renders the loaded principal', async () => {
    renderPage();
    expect(await screen.findByText('Ada Principal')).toBeInTheDocument();
  });

  it('surfaces a principal outage instead of claiming no principal is assigned', async () => {
    api.principal.mockRejectedValueOnce(new Error('principal offline'));
    renderPage();
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('principal offline');
    expect(screen.queryByText(/No principal user is assigned/)).not.toBeInTheDocument();
  });

  // FR-016 / O-05-2: support impersonation is absent from release 1; the
  // backend start/end routes were removed (INV-CONTRACT-032 B7).
  it('offers no impersonation action and mounts no impersonation dialog', async () => {
    renderPage();
    expect(await screen.findByText('Ada Principal')).toBeInTheDocument();
    expect(screen.queryByText(/Impersonate/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId('impersonate-dialog')).not.toBeInTheDocument();
  });

  it('ignores a ?action=impersonate deep link', async () => {
    api.search.value = 'action=impersonate';
    renderPage();
    expect(await screen.findByText('Ada Principal')).toBeInTheDocument();
    expect(screen.queryByTestId('impersonate-dialog')).not.toBeInTheDocument();
  });
});
