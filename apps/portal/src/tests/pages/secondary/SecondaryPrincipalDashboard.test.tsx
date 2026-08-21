import { describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useSchoolStats', () => ({
  useSchoolStats: () => ({ data: { totalStudents: 432, totalStaff: 38, totalClasses: 12, attendanceRate: 91, pendingInvites: 4 }, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

import SecondaryPrincipalDashboard from '@/pages/secondary/SecondaryPrincipalDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SecondaryPrincipalDashboard', () => {
  it('shows tenant-backed totals and explicit unavailable analytics only', () => {
    const { getByTestId, getByText, queryByText, container } = wrap(<SecondaryPrincipalDashboard />);
    const stats = within(getByTestId('secondary-backed-stats'));

    expect(stats.getAllByTestId('card')).toHaveLength(2);
    expect(stats.getByText('Total Students')).toBeTruthy();
    expect(stats.getByText('432')).toBeTruthy();
    expect(stats.getByText('Teaching Staff')).toBeTruthy();
    expect(stats.getByText('38')).toBeTruthy();
    expect(getByText('Academic analytics unavailable')).toBeTruthy();
    expect(getByText('University application analytics are unavailable.')).toBeTruthy();
    expect(getByText('School calendar unavailable')).toBeTruthy();
    expect(container.textContent).not.toContain('Sciences');
    expect(container.textContent).not.toContain('Form 4A');
    expect(container.textContent).not.toContain('University of Nairobi');
    expect(container.textContent).not.toContain('KCSE Registration Deadline');
    expect(queryByText('Uni. Admissions')).toBeNull();
  });

  it('preserves all six secondary-management workflows', () => {
    const { getByTestId } = wrap(<SecondaryPrincipalDashboard />);
    const actions = within(getByTestId('secondary-quick-actions'));

    expect(actions.getAllByTestId('button')).toHaveLength(6);
    expect(actions.getByText('Subject Combinations')).toBeTruthy();
    expect(actions.getByText('Form Streaming')).toBeTruthy();
    expect(actions.getByText('University Apps')).toBeTruthy();
    expect(actions.getByText('KCSE Analytics')).toBeTruthy();
    expect(actions.getByText('Career Counseling')).toBeTruthy();
    expect(actions.getByText('Prefect Board')).toBeTruthy();
  });
});
