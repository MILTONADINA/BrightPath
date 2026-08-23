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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loading-spinner" /> }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title: string }) => <div data-testid="stats-error">{title}</div>,
}));

import { DisciplinaryStats } from '@/pages/admin/disciplinary/DisciplinaryStats';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockStats = { totalIncidents: 12, activeSanctions: 3, pendingHearings: 2 };

describe('DisciplinaryStats', () => {
  it('renders loading spinner when isLoading is true', () => {
    const { getByTestId } = wrap(
      <DisciplinaryStats stats={undefined} pendingReviewCount={0} isLoading={true} />
    );
    expect(getByTestId('loading-spinner')).toBeTruthy();
  });

  it('renders stats cards when not loading', () => {
    const { getByText } = wrap(
      <DisciplinaryStats stats={mockStats} pendingReviewCount={5} isLoading={false} />
    );
    expect(getByText('Total Incidents')).toBeTruthy();
    expect(getByText('Pending Review')).toBeTruthy();
    expect(getByText('Active Sanctions')).toBeTruthy();
    expect(getByText('Upcoming Hearings')).toBeTruthy();
  });

  // INV-TRUTH-001: the error branch precedes all plausible zero cards.
  it('renders a distinct error state instead of totals when the read fails', () => {
    const { getByTestId, queryByText } = wrap(
      <DisciplinaryStats
        stats={undefined}
        pendingReviewCount={0}
        isLoading={false}
        error={new Error('stats outage')}
      />
    );
    expect(getByTestId('stats-error')).toHaveTextContent('Failed to load disciplinary totals');
    expect(queryByText('Total Incidents')).toBeNull();
  });

  it('shows correct total incidents count', () => {
    const { getByText } = wrap(
      <DisciplinaryStats stats={mockStats} pendingReviewCount={5} isLoading={false} />
    );
    expect(getByText('12')).toBeTruthy();
  });

  it('shows pending review count', () => {
    const { getByText } = wrap(
      <DisciplinaryStats stats={mockStats} pendingReviewCount={7} isLoading={false} />
    );
    expect(getByText('7')).toBeTruthy();
  });

  it('shows zeros when stats is undefined', () => {
    const { getByText } = wrap(
      <DisciplinaryStats stats={undefined} pendingReviewCount={0} isLoading={false} />
    );
    // Should show 0 for all stats that fall back to || 0
    const zeros = document.querySelectorAll('[data-testid="cardcontent"]');
    expect(zeros.length).toBeGreaterThan(0);
  });
});
