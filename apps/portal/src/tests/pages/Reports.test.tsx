/**
 * Tests for Reports page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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
  useQuery: () => ({ data: [], isLoading: false }),
  // R66: Reports.tsx now calls useQueryClient() to refresh the report card
  // after a Generate Report — the mock must provide it.
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock('@/lib/api/students', () => ({
  fetchStudentsBasicList: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/api/settings', () => ({
  fetchAcademicYears: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/reports/TermReportCard', () => ({
  TermReportCard: () => <div data-testid="term-report">Term Report</div>,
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
  });
});
