import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const nav = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => nav.navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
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
  it('shows the no-grades empty state and links View All to /student/grades', () => {
    nav.navigate.mockClear();
    const { getByText } = wrap(<GradesCard recentGrades={undefined} />);
    expect(getByText('No grades available yet')).toBeTruthy();
    expect(getByText('Grades will be published when results are released')).toBeTruthy();
    fireEvent.click(getByText('View All'));
    expect(nav.navigate).toHaveBeenCalledWith('/student/grades');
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

  it('shows the attendance rate and present/absent/late counts from the summary', () => {
    nav.navigate.mockClear();
    const { getByText } = wrap(<AttendanceCard attendanceSummary={{ present: 41, absent: 3, late: 2, rate: 89 }} />);
    expect(getByText('89%')).toBeTruthy();
    expect(getByText('Present').previousElementSibling?.textContent).toBe('41');
    expect(getByText('Absent').previousElementSibling?.textContent).toBe('3');
    expect(getByText('Late').previousElementSibling?.textContent).toBe('2');
    fireEvent.click(getByText(/View Full Attendance History/));
    expect(nav.navigate).toHaveBeenCalledWith('/student/attendance');
  });

  it('shows empty assignment and announcement states when there is nothing to show', () => {
    const { getByText } = wrap(<AssignmentsAnnouncementsCards assignments={{ pending: 0, submitted: 0 }} announcements={undefined} />);
    expect(getByText('No assignments at this time')).toBeTruthy();
    expect(getByText('No recent announcements')).toBeTruthy();
  });

  it('shows pending/submitted counts and at most three announcements', () => {
    const announcements = [
      { id: 'a1', subject: 'Sports day', created_at: '2026-03-01T10:00:00' },
      { id: 'a2', subject: 'Exams', created_at: '2026-03-02T10:00:00' },
      { id: 'a3', subject: null },
      { id: 'a4', subject: 'Fourth', created_at: '2026-03-04T10:00:00' },
    ];
    const { getByText, queryByText } = wrap(<AssignmentsAnnouncementsCards assignments={{ pending: 4, submitted: 7 }} announcements={announcements} />);
    expect(getByText('Pending').nextElementSibling?.textContent).toBe('4');
    expect(getByText('Submitted').nextElementSibling?.textContent).toBe('7');
    expect(getByText('Sports day')).toBeTruthy();
    expect(getByText('Mar 1, 2026')).toBeTruthy();
    expect(getByText('Announcement')).toBeTruthy();
    expect(queryByText('Fourth')).toBeNull();
  });
});
