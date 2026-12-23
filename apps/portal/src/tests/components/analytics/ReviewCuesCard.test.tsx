import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const navigate = vi.hoisted(() => vi.fn());
const riskState = vi.hoisted(() => ({ data: null as unknown, isLoading: true, error: null as Error | null }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useReviewCues: () => ({ data: riskState.data, isLoading: riskState.isLoading, error: riskState.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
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

import { ReviewCuesCard } from '@/components/analytics/ReviewCuesCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ReviewCuesCard', () => {
  it('shows only the loading spinner while cues load', () => {
    riskState.isLoading = true;
    riskState.error = null;
    riskState.data = null;
    const { getByTestId, queryByText } = wrap(<ReviewCuesCard />);
    expect(getByTestId('loadingspinner')).toBeInTheDocument();
    expect(queryByText('Review Cues')).toBeNull();
  });

  it('states that there are no review cues for a successful empty read', () => {
    riskState.isLoading = false;
    riskState.error = null;
    riskState.data = [];
    const { getByText, queryByTestId } = wrap(<ReviewCuesCard />);
    expect(getByText('No review cues right now')).toBeInTheDocument();
    expect(queryByTestId('loadingspinner')).toBeNull();
  });

  it('FR-007 shows a suggested cue with reasons, sources and limits, and no score or risk label', () => {
    navigate.mockClear();
    riskState.isLoading = false;
    riskState.error = null;
    riskState.data = Array.from({ length: 6 }, (_, index) => ({
      studentId: `student-${index}`,
      name: `Student ${index}`,
      admissionNumber: `A${index}`,
      class: 'Class 1',
      cue: {
        reasonCodes: ['LOW_ATTENDANCE_SIGNAL'],
        sources: ['attendance'],
        missingSources: [],
        limits: 'A prompt for human review, not a finding.',
        state: 'SUGGESTED',
      },
      totalCues: 6,
    }));
    wrap(<ReviewCuesCard />);

    expect(screen.getAllByText('Suggested - needs review')).toHaveLength(5);
    expect(screen.getAllByText(/Recorded attendance is below the usual range/)).toHaveLength(5);
    expect(screen.getAllByText(/A prompt for human review, not a finding\./).length).toBeGreaterThan(0);
    expect(screen.queryByText(/risk/i)).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.getByText('Showing 5 of 6 cues.')).toBeInTheDocument();

    fireEvent.click(screen.getAllByText('View Details')[0]);
    expect(navigate).toHaveBeenCalledWith('/students/student-0/details');
  });

  it('does not render a zero/empty cue result when the read failed', () => {
    riskState.isLoading = false;
    riskState.data = undefined;
    riskState.error = new Error('cue read failed');
    wrap(<ReviewCuesCard />);
    expect(screen.getByText('Review cues unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No review cues right now')).toBeNull();
  });
});
