import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
let timetableError: Error | null = null;

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'teacher' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/hooks/useTimetable', () => ({
  useTeacherTimetable: () => ({ data: [], isLoading: false, error: timetableError, refetch: vi.fn() })
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

vi.mock('@/lib/api/teacher-portal', () => ({
  teacherPortalService: {
    getCurrentTerm: vi.fn().mockResolvedValue(null),
    getTermAssessments: vi.fn().mockResolvedValue([]),
    getGradeCountsByAssessment: vi.fn().mockResolvedValue(null),
    getClassStudentCount: vi.fn().mockResolvedValue(0),
  }
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="pageheader"><h1>{title}</h1><p>{description}</p></div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loadingspinner" />
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/pages/teacher/GradeEntryStatusCard', () => ({
  GradeEntryStatusCard: (props: any) => <div data-testid="GradeEntryStatusCard" />
}));

import GradeEntry from '@/pages/teacher/GradeEntry';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradeEntry', () => {
  it('INV-TRUTH-001: distinguishes a timetable outage from no classes', async () => { timetableError = new Error('offline'); const { findByTestId, queryByText } = wrap(<GradeEntry />); expect(await findByTestId('read-error')).toBeTruthy(); expect(queryByText(/No classes assigned/)).toBeNull(); timetableError = null; });
  it('renders without crashing', () => {
    const { container } = wrap(<GradeEntry />);
    expect(container).toBeTruthy();
  });

  it('renders Grade Entry heading', () => {
    const { getByText } = wrap(<GradeEntry />);
    expect(getByText('Grade Entry')).toBeTruthy();
  });

  it('shows no classes alert when timetable is empty', () => {
    const { getByText } = wrap(<GradeEntry />);
    expect(getByText(/No classes assigned/i)).toBeTruthy();
  });
});
