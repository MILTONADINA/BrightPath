import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const route = vi.hoisted(() => ({ params: {} as Record<string, string>, search: new URLSearchParams() }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => route.params, useSearchParams: () => [route.search, vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const backendGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: backendGet }
}));

vi.mock('@/lib/api/grades', () => ({
  fetchAssessmentById: vi.fn()
}));

vi.mock('@/lib/api/teacher', () => ({
  fetchGradeRoster: vi.fn(),
  saveGrades: vi.fn()
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/pages/teacher/GradeEntryStudentRow', () => ({
  GradeEntryStudentRow: (props: any) => <div data-testid="GradeEntryStudentRow">{props.children || 'GradeEntryStudentRow'}</div>
}));

vi.mock('@/pages/teacher/GradeEntryProgressCard', () => ({
  GradeEntryProgressCard: (props: any) => <div data-testid="GradeEntryProgressCard">{props.children || 'GradeEntryProgressCard'}</div>
}));

import GradeEntryDetail from '@/pages/teacher/GradeEntryDetail';
import { fetchAssessmentById } from '@/lib/api/grades';
import type { Assessment } from '@/lib/api/grades/core';
import { fetchGradeRoster } from '@/lib/api/teacher';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradeEntryDetail', () => {
  const assessment = (overrides: Partial<Assessment>): Assessment => ({
    id: 'asm-1', tenant_id: 't1', name: 'Midterm', type: 'exam', weight: 1, max_marks: 50,
    status: 'published', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...overrides,
  });

  beforeEach(() => {
    route.params = {};
    route.search = new URLSearchParams();
    vi.mocked(fetchAssessmentById).mockReset();
    vi.mocked(fetchGradeRoster).mockReset();
    backendGet.mockReset();
  });

  it('refuses to load and explains when the assessment, class or subject is missing', () => {
    const { getByText } = wrap(<GradeEntryDetail />);
    expect(getByText('Missing required parameters. Please go back and select class and subject.')).toBeTruthy();
    expect(getByText(/Back to Grade Entry/)).toBeTruthy();
    expect(fetchAssessmentById).not.toHaveBeenCalled();
    expect(fetchGradeRoster).not.toHaveBeenCalled();
  });

  it('loads the assessment and tenant roster for the route and shows the empty-class state', async () => {
    route.params = { assessmentId: 'asm-1' };
    route.search = new URLSearchParams('class=cls-1&subject=sub-1');
    vi.mocked(fetchAssessmentById).mockResolvedValue(assessment({}));
    vi.mocked(fetchGradeRoster).mockResolvedValue({ students: [] });
    backendGet.mockImplementation(async (url: string) => ({
      data: url === '/classes/cls-1' ? { name: 'Form 2B' } : { name: 'Chemistry', code: 'CHE' },
    }));
    const qcLocal = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByText } = render(
      <QueryClientProvider client={qcLocal}><MemoryRouter><GradeEntryDetail /></MemoryRouter></QueryClientProvider>
    );
    expect(await findByText('No students enrolled in this class.')).toBeTruthy();
    expect(fetchAssessmentById).toHaveBeenCalledWith('asm-1');
    expect(fetchGradeRoster).toHaveBeenCalledWith('t1', 'asm-1', 'cls-1', 'sub-1');
    expect(backendGet).toHaveBeenCalledWith('/classes/cls-1');
    expect(backendGet).toHaveBeenCalledWith('/academic/subjects/sub-1');
  });

  it('shows the read failure instead of an empty roster when the roster cannot be loaded', async () => {
    route.params = { assessmentId: 'asm-2' };
    route.search = new URLSearchParams('class=cls-1&subject=sub-1');
    vi.mocked(fetchAssessmentById).mockResolvedValue(assessment({ id: 'asm-2', name: 'Quiz', max_marks: 10, type: 'quiz' }));
    vi.mocked(fetchGradeRoster).mockRejectedValue(new Error('roster offline'));
    backendGet.mockResolvedValue({ data: {} });
    const qcLocal = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByText, queryByText } = render(
      <QueryClientProvider client={qcLocal}><MemoryRouter><GradeEntryDetail /></MemoryRouter></QueryClientProvider>
    );
    expect(await findByText('roster offline')).toBeTruthy();
    expect(queryByText('No students enrolled in this class.')).toBeNull();
  });
});
