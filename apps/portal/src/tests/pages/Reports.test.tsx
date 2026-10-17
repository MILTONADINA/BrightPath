/**
 * Tests for Reports page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'p1', tenant_id: 't1', school_id: 's1' },
  }),
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => {
    if (queryKey[0] === 'students-for-reports') {
      return {
        data: [{ id: 'student-row-uuid', admission_number: 'ADM-1', profiles: { full_name: 'Tagged Learner' } }],
        isLoading: false,
        isError: false,
      };
    }
    if (queryKey[0] === 'report-terms') {
      return {
        data: [{ id: 'term-row-uuid', name: 'Real Term Row', start_date: '2026-01-05', end_date: '2026-04-02' }],
        isLoading: false,
        isError: false,
      };
    }
    throw new Error(`unexpected query: ${queryKey[0]}`);
  },
  // R66: Reports.tsx now calls useQueryClient() to refresh the report card
  // after a Generate Report — the mock must provide it.
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock('@/lib/api/students', () => ({
  fetchStudentsBasicList: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/api/reports', () => ({
  fetchReportTerms: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) => (
    <select value={value} onChange={(event) => onValueChange(event.target.value)}>{children}</select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ value, children }: any) => <option value={value}>{children}</option>,
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/reports/TermReportCard', () => ({
  TermReportCard: ({ studentId, termId }: { studentId: string; termId: string }) => (
    <div data-testid="term-report">{studentId}|{termId}</div>
  ),
}));

vi.mock('@/components/reports/BulkReportGenerator', () => ({
  BulkReportGenerator: () => <div data-testid="bulk-report">Bulk Report</div>,
}));

vi.mock('@/components/reports/ClassReportCard', () => ({
  ClassReportCard: () => <div data-testid="class-report">Class Report</div>,
}));

vi.mock('@/components/reports/FinancialReportCard', () => ({
  FinancialReportCard: () => <div data-testid="financial-report">Financial Report</div>,
}));

vi.mock('@/components/reports/AttendanceReportCard', () => ({
  AttendanceReportCard: () => <div data-testid="attendance-report">Attendance Report</div>,
}));

import Reports from '@/pages/Reports';

describe('Reports page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crash', () => {
    render(<Reports />);
    expect(screen.getByText('Reports')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<Reports />);
    expect(screen.getByText('Generate and view comprehensive academic and administrative reports')).toBeInTheDocument();
  });

  it('shows tab triggers for all report types', () => {
    render(<Reports />);
    expect(screen.getAllByText(/Student Reports|Student/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Class Reports|Class/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bulk Reports|Bulk/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Financial Reports|Financial/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Attendance Reports|Attendance/).length).toBeGreaterThan(0);
  });

  it('shows student report generation card', () => {
    render(<Reports />);
    expect(screen.getByText('Generate Student Report')).toBeInTheDocument();
  });

  it('shows Generate Report button', () => {
    render(<Reports />);
    expect(screen.getByText('Generate Report')).toBeInTheDocument();
  });

  it('shows student and term selectors', () => {
    render(<Reports />);
    expect(screen.getAllByText('Student').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Term').length).toBeGreaterThan(0);
    expect(screen.getByRole('option', { name: 'Real Term Row' })).toHaveValue('term-row-uuid');
  });

  it('requires both tagged row IDs and passes the real term UUID to the report card', () => {
    render(<Reports />);
    const [studentSelect, termSelect] = screen.getAllByRole('combobox');
    const generate = screen.getByRole('button', { name: /Generate Report/ });

    expect(generate).toBeDisabled();
    expect(screen.queryByTestId('term-report')).toBeNull();

    fireEvent.change(studentSelect, { target: { value: 'student-row-uuid' } });
    expect(generate).toBeDisabled();
    expect(screen.queryByTestId('term-report')).toBeNull();

    fireEvent.change(termSelect, { target: { value: 'term-row-uuid' } });
    expect(generate).toBeEnabled();
    expect(screen.getByTestId('term-report')).toHaveTextContent('student-row-uuid|term-row-uuid');
  });
});
