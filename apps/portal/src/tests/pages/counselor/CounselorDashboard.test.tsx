import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

const counseling = vi.hoisted(() => ({
  sessions: { data: [] as unknown[], isLoading: false, error: null as Error | null, refetch: vi.fn(() => Promise.resolve()) },
  welfare: { data: [] as unknown[], isLoading: false, error: null as Error | null, refetch: vi.fn(() => Promise.resolve()) },
}));
vi.mock('@/hooks/useCounseling', () => ({
  useCounselingSessions: () => counseling.sessions,
  useWelfareRecords: () => counseling.welfare,
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry: () => void }) => <button type="button" onClick={retry}>Retry</button>,
}));

import CounselorDashboard from '@/pages/counselor/CounselorDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CounselorDashboard', () => {
  beforeEach(() => {
    Object.assign(counseling.sessions, { data: [], isLoading: false, error: null });
    Object.assign(counseling.welfare, { data: [], isLoading: false, error: null });
    counseling.sessions.refetch.mockClear();
    counseling.welfare.refetch.mockClear();
  });

  it('shows genuine zero tiles and the no-recent-sessions message when both reads succeed empty', () => {
    wrap(<CounselorDashboard />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Counselor Dashboard');
    expect(screen.getByText('Total Sessions').closest('[data-testid="card"]')).toHaveTextContent('0');
    expect(screen.getByText('No recent sessions. Schedule a session to get started.')).toBeInTheDocument();
  });

  it('does not show a zero Total Sessions tile while the reads are still loading', () => {
    counseling.sessions.isLoading = true;
    wrap(<CounselorDashboard />);
    expect(screen.getByText('Total Sessions').closest('[data-testid="card"]')).not.toHaveTextContent('0');
  });

  it('replaces the dashboard with a retry that refetches both reads when the welfare read fails', () => {
    counseling.welfare.error = new Error('welfare down');
    wrap(<CounselorDashboard />);
    expect(screen.queryByText('Total Sessions')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(counseling.sessions.refetch).toHaveBeenCalledTimes(1);
    expect(counseling.welfare.refetch).toHaveBeenCalledTimes(1);
  });
});
