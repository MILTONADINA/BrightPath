import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUseDeployments = vi.fn(() => ({ data: [], isLoading: false, error: null }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useDeployments', () => ({
  useDeployments: () => mockUseDeployments(),
  Deployment: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

import PlatformDeployments from '@/pages/platform/PlatformDeployments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const deployedFixture = [
  {
    id: 'd1',
    version: '1.2.3',
    environment: 'production',
    status: 'deployed',
    deployed_at: new Date().toISOString(),
    waves: [{ name: 'Wave 1', progress: 100, status: 'complete' }],
    release_notes: 'Initial release notes here',
  },
];

describe('PlatformDeployments', () => {
  it('renders without crashing', () => {
    mockUseDeployments.mockReturnValue({ data: [], isLoading: false, error: null });
    const { container } = wrap(<PlatformDeployments />);
    expect(container).toBeTruthy();
  });

  it('renders release notes inline and exposes no inert action buttons', () => {
    mockUseDeployments.mockReturnValue({ data: deployedFixture as any, isLoading: false, error: null });
    const { container } = wrap(<PlatformDeployments />);
    // Release notes are shown directly (no redundant "View Release Notes" button).
    expect(screen.getByText('Initial release notes here')).toBeTruthy();
    expect(screen.queryByText('View Release Notes')).toBeNull();
    expect(screen.queryByText('New Deployment')).toBeNull();
    // useDeployments is read-only — the page must not render any inert <button>.
    expect(container.querySelectorAll('button').length).toBe(0);
  });
});
