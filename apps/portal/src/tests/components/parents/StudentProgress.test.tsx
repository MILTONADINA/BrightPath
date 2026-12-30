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

vi.mock('@/hooks/useStudentStats', () => ({
  useStudentStats: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/parent', () => ({
  fetchStudentSubjectPerformance: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { StudentProgress } from '@/components/parents/StudentProgress';
import { fetchStudentSubjectPerformance } from '@/lib/api/parent';
import type { SubjectPerformance } from '@/lib/api/parent/student-data';

const ROWS: SubjectPerformance[] = [
  { subject: 'Mathematics', term1: 80, term2: null, term3: null, average: 80, grade: 'A', position: 1 },
  { subject: 'English', term1: 60, term2: 60, term3: null, average: 60, grade: 'C', position: 2 },
];

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentProgress', () => {
  it('fetches subject performance for the student, renders each subject row and the derived overall grade', async () => {
    vi.mocked(fetchStudentSubjectPerformance).mockResolvedValue(ROWS);
    wrap(<StudentProgress studentId="id1" />);
    expect(await screen.findByText('Mathematics')).toBeInTheDocument();
    expect(fetchStudentSubjectPerformance).toHaveBeenCalledWith('id1');
    expect(screen.getByText('English')).toBeInTheDocument();
    expect(screen.getAllByText('70.0%')).toHaveLength(2);
    expect(screen.getByText('B')).toBeInTheDocument();
    expect(screen.getAllByText('N/A')).toHaveLength(3);
    expect(screen.queryByText('No grade data available')).toBeNull();
    // useStudentStats is still loading: recent assessments show skeletons, not the empty message.
    expect(screen.queryByText('No recent assessments found')).toBeNull();
    expect(screen.getAllByTestId('skeleton')).toHaveLength(3);
  });
});
