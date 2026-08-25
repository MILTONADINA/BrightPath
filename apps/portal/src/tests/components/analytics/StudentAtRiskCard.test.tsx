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
  useStudentsAtRisk: () => ({ data: riskState.data, isLoading: riskState.isLoading, error: riskState.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

import { StudentAtRiskCard } from '@/components/analytics/StudentAtRiskCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentAtRiskCard', () => {
  it('renders StudentAtRiskCard without crashing', () => {
    const { container } = wrap(<StudentAtRiskCard />);
    expect(container).toBeTruthy();
  });

  it('opens one student and the complete risk dashboard', () => {
    navigate.mockClear();
    riskState.isLoading = false;
    riskState.data = Array.from({ length: 6 }, (_, index) => ({
      id: `student-${index}`,
      name: `Student ${index}`,
      admissionNumber: `A${index}`,
      class: 'Class 1',
      riskLevel: 'high',
      riskScore: 90,
      reasons: ['Attendance'],
    }));
    wrap(<StudentAtRiskCard />);

    fireEvent.click(screen.getAllByText('View Details')[0]);
    expect(navigate).toHaveBeenCalledWith('/students/student-0/details');
    fireEvent.click(screen.getByText('View All At-Risk Students'));
    expect(navigate).toHaveBeenCalledWith('/analytics/predictive');
  });

  it('does not render a zero/empty risk result when the read failed', () => {
    riskState.isLoading = false;
    riskState.data = undefined;
    riskState.error = new Error('risk read failed');
    wrap(<StudentAtRiskCard />);
    expect(screen.getByText('At-risk students unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No students at risk')).toBeNull();
  });
});
