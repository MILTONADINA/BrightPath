import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { GradesCard, AttendanceCard, AssignmentsAnnouncementsCards } from '@/pages/student/StudentGradesAttendanceCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradesCard', () => {
  it('renders GradesCard without crashing', () => {
    const { container } = wrap(<GradesCard recentGrades={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders the precomputed percentage and letter_grade from the real grade shape', () => {
    const grades = [
      { id: 'g1', marks_obtained: '85.00', max_marks: 100, percentage: '85.00', letter_grade: 'A', subjects: { name: 'Math' }, assessments: { name: 'Midterm' } },
    ];
    const { getByText } = wrap(<GradesCard recentGrades={grades as any} />);
    expect(getByText('85%')).toBeTruthy();
    expect(getByText('A')).toBeTruthy();
  });

  it('falls back to marks_obtained/max_marks when percentage is absent', () => {
    const grades = [
      { id: 'g2', marks_obtained: '9', max_marks: 20, letter_grade: 'C', subjects: { name: 'Bio' }, assessments: { name: 'Quiz' } },
    ];
    const { getByText } = wrap(<GradesCard recentGrades={grades as any} />);
    expect(getByText('45%')).toBeTruthy();
    expect(getByText('C')).toBeTruthy();
  });

  it('renders AttendanceCard without crashing', () => {
    const { container } = wrap(<AttendanceCard attendanceSummary={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders AssignmentsAnnouncementsCards without crashing', () => {
    const { container } = wrap(<AssignmentsAnnouncementsCards assignments={undefined as any} announcements={undefined as any} />);
    expect(container).toBeTruthy();
  });
});
