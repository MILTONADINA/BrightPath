import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const asg = vi.hoisted(() => ({
  query: { data: undefined as unknown[] | undefined, isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
vi.mock('@/hooks/useAssignments', () => ({
  useTeacherAssignments: () => asg.query,
}));

vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({ canAccessRoute: () => true }) }));

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import AssignmentsDashboard from '@/pages/lms/AssignmentsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssignmentsDashboard', () => {
  beforeEach(() => {
    asg.query = { data: [], isLoading: false, error: null, refetch: vi.fn() };
  });

  it('shows the labelled loading skeleton while assignments load', () => {
    asg.query = { ...asg.query, data: undefined, isLoading: true };
    wrap(<AssignmentsDashboard />);
    expect(screen.getByRole('status', { name: 'Loading assignments' })).toBeInTheDocument();
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('shows a retryable error notice, not the empty state, when the read fails', () => {
    asg.query = { ...asg.query, data: undefined, error: new Error('boom') };
    wrap(<AssignmentsDashboard />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('No assignments yet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(asg.query.refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state and an enabled New assignment button when there are no assignments', () => {
    wrap(<AssignmentsDashboard />);
    expect(screen.getByText('No assignments yet')).toBeInTheDocument();
    expect(screen.getByText('0 assignments')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New assignment' })).toBeEnabled();
  });

  it('lists each assignment with course, class and status and a named Publish action', () => {
    asg.query = {
      ...asg.query,
      data: [
        { id: 'a1', title: 'Fractions worksheet', status: 'draft', due_date: null, class_id: 'c1', courses: { course_name: 'Mathematics' }, classes: { name: 'Grade 5 Blue' } },
      ],
    };
    wrap(<AssignmentsDashboard />);
    expect(screen.getByText('1 assignment')).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /Fractions worksheet/ });
    expect(within(row).getByText('Mathematics')).toBeInTheDocument();
    expect(within(row).getByText('Grade 5 Blue')).toBeInTheDocument();
    expect(within(row).getByText('draft')).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Publish Fractions worksheet' })).toBeEnabled();
  });
});
