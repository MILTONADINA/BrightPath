import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const navigateSpy = vi.fn();
let currentSearch = new URLSearchParams();

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateSpy,
    useParams: () => ({}),
    useSearchParams: () => [currentSearch, vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

import PlatformSubscriptions from '@/pages/platform/PlatformSubscriptions';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PlatformSubscriptions', () => {
  beforeEach(() => {
    navigateSpy.mockClear();
    currentSearch = new URLSearchParams();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PlatformSubscriptions />);
    expect(container).toBeTruthy();
  });

  it('does not show the billing-issues banner without ?filter=issues', () => {
    wrap(<PlatformSubscriptions />);
    expect(screen.queryByTestId('billing-issues-alert')).toBeNull();
  });

  // R6-28 regression: the platform dashboard's "View All Payment Issues"
  // drill-down lands here with ?filter=issues; the page must acknowledge it.
  it('surfaces a billing-issues banner when ?filter=issues is present', () => {
    currentSearch = new URLSearchParams('filter=issues');
    wrap(<PlatformSubscriptions />);
    expect(screen.getByTestId('billing-issues-alert')).toBeInTheDocument();
  });

  it('routes the billing-issues banner CTA to the revenue dashboard', () => {
    currentSearch = new URLSearchParams('filter=issues');
    wrap(<PlatformSubscriptions />);
    fireEvent.click(screen.getByText('View overdue tenants'));
    expect(navigateSpy).toHaveBeenCalledWith('/platform-admin/revenue');
  });
});
