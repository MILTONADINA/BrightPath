import { describe, it, expect, vi } from 'vitest';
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

const examState = vi.hoisted(() => ({
  periods: [] as Array<Record<string, unknown>>,
  timetable: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/hooks/useTertiaryExams', () => ({
  useExamPeriods: () => ({ data: examState.periods, isLoading: false, error: null, refetch: vi.fn() }),
  useTertiaryExamTimetable: () => ({ data: examState.timetable, isLoading: false, error: null, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import ExamManagementPage from '@/pages/admin/ExamManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ExamManagementPage', () => {
  it('shows the empty-periods message when no exam periods exist', () => {
    examState.periods = [];
    wrap(<ExamManagementPage />);
    expect(screen.getByText('No exam periods have been created yet')).toBeInTheDocument();
  });

  it('renders the canonical period fields and omits unsupported columns', () => {
    examState.periods = [{
      id: 'period-1',
      semester_id: 'semester-1',
      name: 'Semester One Finals',
      start_date: '2026-05-01',
      end_date: '2026-05-14',
      status: 'in_progress',
    }];
    wrap(<ExamManagementPage />);

    expect(screen.getAllByText('Semester One Finals').length).toBeGreaterThan(0);
    expect(screen.queryByText('Type')).not.toBeInTheDocument();
    expect(screen.queryByText('Registration')).not.toBeInTheDocument();
  });
});
