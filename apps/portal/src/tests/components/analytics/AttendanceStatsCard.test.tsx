import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>
}));

const fetchAttendanceBreakdown = vi.fn();
vi.mock('@/lib/api/analytics', () => ({
  fetchAttendanceBreakdown: () => fetchAttendanceBreakdown(),
}));

import { AttendanceStatsCard } from '@/components/analytics/AttendanceStatsCard';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('AttendanceStatsCard', () => {
  beforeEach(() => {
    fetchAttendanceBreakdown.mockReset();
  });

  it('renders the live present/absent/late percentages from the backend', async () => {
    fetchAttendanceBreakdown.mockResolvedValue({
      total: 100,
      slices: [
        { status: 'present', label: 'Present', count: 88, percentage: 88 },
        { status: 'absent', label: 'Absent', count: 8, percentage: 8 },
        { status: 'late', label: 'Late', count: 4, percentage: 4 },
      ],
    });
    wrap(<AttendanceStatsCard />);

    await waitFor(() => expect(screen.getByText('88%')).toBeInTheDocument());
    expect(screen.getByText('Present')).toBeInTheDocument();
    expect(screen.getByText('8%')).toBeInTheDocument();
    expect(screen.getByText('4%')).toBeInTheDocument();
    // The fabricated 92.3% hardcode must be gone.
    expect(screen.queryByText('92.3%')).not.toBeInTheDocument();
    const bars = screen.getAllByTestId('progress');
    expect(bars.map((b) => b.getAttribute('data-value'))).toEqual(['88', '8', '4']);
  });

  it('shows an empty state when no attendance has been recorded', async () => {
    fetchAttendanceBreakdown.mockResolvedValue({ total: 0, slices: [] });
    wrap(<AttendanceStatsCard />);

    await waitFor(() =>
      expect(screen.getByText(/No attendance has been recorded/i)).toBeInTheDocument(),
    );
    expect(screen.queryByTestId('progress')).not.toBeInTheDocument();
  });

  it('shows an error state when the query fails', async () => {
    fetchAttendanceBreakdown.mockRejectedValue(new Error('boom'));
    wrap(<AttendanceStatsCard />);

    await waitFor(() =>
      expect(screen.getByText(/Unable to load attendance breakdown/i)).toBeInTheDocument(),
    );
  });
});
