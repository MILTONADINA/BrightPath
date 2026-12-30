import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const act = vi.hoisted(() => ({
  state: { data: undefined as ActivityItem[] | undefined, isLoading: true },
  useStudentActivities: vi.fn(),
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudentActivities: (studentId: string) => {
    act.useStudentActivities(studentId);
    return act.state;
  },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>
}));

import { StudentActivityLog } from '@/components/students/StudentActivityLog';
import type { ActivityItem } from '@/lib/api/students/core';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentActivityLog', () => {
  beforeEach(() => {
    act.state = { data: undefined, isLoading: true };
    act.useStudentActivities.mockClear();
  });

  it('asks for the given student and shows only the loading card while loading', () => {
    const { getByText, queryByText } = wrap(<StudentActivityLog studentId="id1" />);
    expect(act.useStudentActivities).toHaveBeenCalledWith('id1');
    expect(getByText('Activity Log')).toBeInTheDocument();
    expect(queryByText('Recent Activity')).not.toBeInTheDocument();
  });

  it('shows the empty message when the student has no activity', () => {
    act.state = { data: [], isLoading: false };
    const { getByText } = wrap(<StudentActivityLog studentId="id1" />);
    expect(getByText('No recent activity found.')).toBeInTheDocument();
  });

  it('lists each activity with its score or amount', () => {
    act.state = {
      isLoading: false,
      data: [
        { id: 'a1', type: 'grade', description: 'Maths test graded', timestamp: new Date().toISOString(), score: '78%' },
        { id: 'a2', type: 'payment', description: 'Fees paid', timestamp: new Date().toISOString(), amount: 'KES 5,000' },
      ],
    };
    const { getByText, queryByText } = wrap(<StudentActivityLog studentId="id1" />);
    expect(getByText('Recent Activity')).toBeInTheDocument();
    expect(getByText('Maths test graded')).toBeInTheDocument();
    expect(getByText('Score: 78%')).toBeInTheDocument();
    expect(getByText('Fees paid')).toBeInTheDocument();
    expect(getByText('Amount: KES 5,000')).toBeInTheDocument();
    expect(queryByText('No recent activity found.')).not.toBeInTheDocument();
  });
});
