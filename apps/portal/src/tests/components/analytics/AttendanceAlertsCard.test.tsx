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

const fetchStudentsAtRisk = vi.fn();
vi.mock('@/lib/api/analytics', () => ({ fetchStudentsAtRisk: () => fetchStudentsAtRisk() }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children, ...props }: any) => <div data-testid="tooltip" {...props}>{children}</div>,
  TooltipContent: ({ children, ...props }: any) => <div data-testid="tooltipcontent" {...props}>{children}</div>,
  TooltipProvider: ({ children, ...props }: any) => <div data-testid="tooltipprovider" {...props}>{children}</div>,
  TooltipTrigger: ({ children, ...props }: any) => <div data-testid="tooltiptrigger" {...props}>{children}</div>
}));

vi.mock('@/components/communication/CommunicationDialog', () => ({
  CreateCommunicationDialog: ({ children, ...props }: any) => <div data-testid="createcommunicationdialog" {...props}>{children}</div>
}));

import { AttendanceAlertsCard } from '@/components/analytics/AttendanceAlertsCard';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('AttendanceAlertsCard', () => {
  beforeEach(() => {
    fetchStudentsAtRisk.mockReset();
  });

  it('renders without crashing', () => {
    fetchStudentsAtRisk.mockResolvedValue([]);
    const { container } = wrap(<AttendanceAlertsCard />);
    expect(container).toBeTruthy();
  });

  it('renders the queried at-risk students with real ids and reasons', async () => {
    fetchStudentsAtRisk.mockResolvedValue([
      {
        id: 'real-student-uuid',
        name: 'Amina Hassan',
        admissionNumber: 'ADM-001',
        class: 'Form 3 East',
        riskScore: 80,
        riskLevel: 'high',
        reasons: ['Poor attendance', 'Low academic performance'],
        averageGrade: 42,
        attendanceRate: 60,
      },
    ]);
    wrap(<AttendanceAlertsCard />);
    await waitFor(() => expect(screen.getByText('Amina Hassan')).toBeTruthy());
    expect(screen.getByText('Poor attendance; Low academic performance')).toBeTruthy();
    // No fabricated seed students should ever appear.
    expect(screen.queryByText('John Kamau')).toBeNull();
    expect(screen.queryByText('Mary Wanjiku')).toBeNull();
  });

  it('renders an empty state when there are no alerts', async () => {
    fetchStudentsAtRisk.mockResolvedValue([]);
    wrap(<AttendanceAlertsCard />);
    await waitFor(() => expect(screen.getByText('No attendance alerts right now.')).toBeTruthy());
  });

  it('renders an error state when the query fails', async () => {
    fetchStudentsAtRisk.mockRejectedValue(new Error('boom'));
    wrap(<AttendanceAlertsCard />);
    await waitFor(() => expect(screen.getByText('Unable to load attendance alerts. Please try again.')).toBeTruthy());
  });
});
