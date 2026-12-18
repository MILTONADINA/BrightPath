import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const assessmentsState = vi.hoisted(() => ({
  current: { data: [] as unknown[], isLoading: false, error: null as Error | null },
}));
vi.mock('@/hooks/useGrades', () => ({
  useAssessments: () => assessmentsState.current,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import ExamDashboard from '@/pages/exam/ExamDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ExamDashboard', () => {
  beforeEach(() => {
    assessmentsState.current = { data: [], isLoading: false, error: null };
  });

  it('shows zeroed stat cards and "No assessments created yet." for an empty school', () => {
    wrap(<ExamDashboard />);
    expect(screen.getByText('Total Assessments')).toBeInTheDocument();
    expect(screen.getByText('Pending Verification')).toBeInTheDocument();
    expect(screen.getByText('No assessments created yet.')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load assessment data. Please try again.')).not.toBeInTheDocument();
  });

  it('counts pending and verified assessments from the loaded rows', () => {
    assessmentsState.current = {
      data: [
        { id: 'a1', name: 'Maths CAT', status: 'draft', date: '2020-01-01', subjects: { name: 'Maths' } },
        { id: 'a2', name: 'English CAT', status: 'submitted', date: '2020-01-01', subjects: { name: 'English' } },
        { id: 'a3', name: 'Physics Exam', status: 'verified', date: '2020-01-01', subjects: { name: 'Physics' } },
      ],
      isLoading: false,
      error: null,
    };
    wrap(<ExamDashboard />);
    const valueOf = (label: string) => screen.getByText(label).closest('[data-testid="card"]')?.textContent ?? '';
    expect(valueOf('Total Assessments')).toBe('Total Assessments3');
    expect(valueOf('Pending Verification')).toBe('Pending Verification2');
    expect(valueOf('Verified')).toBe('Verified1');
    expect(screen.queryByText('No assessments created yet.')).not.toBeInTheDocument();
  });

  it('shows the load-failure message instead of zeroed stats when assessments fail to load', () => {
    assessmentsState.current = { data: [], isLoading: false, error: new Error('offline') };
    wrap(<ExamDashboard />);
    expect(screen.getByText('Failed to load assessment data. Please try again.')).toBeInTheDocument();
    expect(screen.queryByText('No assessments created yet.')).not.toBeInTheDocument();
  });
});
