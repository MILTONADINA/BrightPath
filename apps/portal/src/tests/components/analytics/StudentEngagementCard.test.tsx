import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const engagementState = vi.hoisted(() => ({
  data: undefined as unknown,
  isLoading: true,
  error: null as Error | null,
}));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useStudentEngagement: () => ({ ...engagementState, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

import { StudentEngagementCard } from '@/components/analytics/StudentEngagementCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentEngagementCard', () => {
  beforeEach(() => {
    engagementState.data = undefined;
    engagementState.isLoading = true;
    engagementState.error = null;
  });

  it('shows only the loading spinner while engagement loads', () => {
    wrap(<StudentEngagementCard />);
    expect(screen.getByTestId('loadingspinner')).toBeInTheDocument();
    expect(screen.queryByText('Participation')).not.toBeInTheDocument();
    expect(screen.queryByText('Student engagement unavailable')).not.toBeInTheDocument();
  });

  it('shows a failure instead of an empty engagement result', () => {
    engagementState.isLoading = false;
    engagementState.error = new Error('engagement failed');
    wrap(<StudentEngagementCard />);
    expect(screen.getByText('Student engagement unavailable')).toBeInTheDocument();
  });

  it('excludes unavailable participation from the measured headline', () => {
    engagementState.isLoading = false;
    engagementState.data = {
      attendance: {
        score: 93,
        change: null,
        trend: null,
        description: 'Present 93/100 days',
      },
      submissions: {
        score: 81,
        change: null,
        trend: null,
        description: '20 graded records (avg 81%)',
      },
      participation: {
        score: null,
        change: null,
        trend: null,
        description: 'Participation data is unavailable',
      },
    };

    wrap(<StudentEngagementCard />);

    // (93 + 81) / 2 = 87. The absent participation metric must not be treated
    // as a measured zero, which previously deflated the headline to 58.
    expect(screen.getByText('87%')).toBeInTheDocument();
    expect(screen.getByText('Participation')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.queryByText('58%')).toBeNull();
    expect(screen.getAllByTestId('progress')).toHaveLength(2);
    expect(screen.queryByTestId('badge')).toBeNull();
  });

  it('renders an explicit unavailable headline when no score can be measured', () => {
    engagementState.isLoading = false;
    engagementState.data = {
      attendance: { score: null, change: null, trend: null, description: 'No attendance data available' },
      submissions: { score: null, change: null, trend: null, description: 'No graded-work data available' },
      participation: { score: null, change: null, trend: null, description: 'Participation data is unavailable' },
    };

    wrap(<StudentEngagementCard />);

    expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText('No engagement metrics are available yet.')).toBeInTheDocument();
  });
});
