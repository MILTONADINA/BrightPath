import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const toastSpy = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastSpy }) }));

const inProgressTenant = {
  tenant_id: 't1',
  tenant_name: 'Acme School',
  status: 'in_progress',
  completion_percent: 50,
  created_at: new Date().toISOString(),
  completed_steps: ['0'],
  total_steps: 11,
  last_activity_at: new Date().toISOString(),
};

vi.mock('@/hooks/useOrganization', () => ({
  useTenantOnboardingStatus: () => ({
    data: { items: [inProgressTenant], total: 137, hasMore: true, nextCursor: 't1' },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  })
}));

// Mutation control: the removed hook exposes only the legacy stub result.
vi.mock('@/hooks/usePlatform', () => ({
  useOnboardingStatus: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, variant, size, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

import OnboardingStatusTracker from '@/pages/platform/OnboardingStatusTracker';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OnboardingStatusTracker', () => {
  it('renders without crashing', () => {
    wrap(<OnboardingStatusTracker />);
    expect(screen.getByText('Acme School')).toBeInTheDocument();
  });

  it('decodes the canonical page and scopes capped counts honestly (INV-CONTRACT-004)', () => {
    wrap(<OnboardingStatusTracker />);
    const totalCard = screen.getByText('Total Tenants').closest('[data-testid="card"]');
    expect(totalCard).toHaveTextContent('137');
    expect(screen.getByText('Complete shown')).toBeInTheDocument();
    expect(screen.getByText('In progress shown')).toBeInTheDocument();
    expect(screen.getByText('Stalled shown')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 137 newest tenants')).toBeInTheDocument();
    expect(screen.getByText('1 / 11')).toBeInTheDocument();
  });

  it('renders the Remind button as a disabled non-actionable placeholder (no fake send)', () => {
    toastSpy.mockClear();
    const { getByTestId } = wrap(<OnboardingStatusTracker />);
    const remind = getByTestId('button') as HTMLButtonElement;
    expect(remind).toBeDisabled();
    // Clicking must not fire a "Reminder sent" toast — nothing actually leaves the system.
    fireEvent.click(remind);
    expect(toastSpy).not.toHaveBeenCalled();
  });
});
