/**
 * Tests for StudentGrades page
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
    profile: { id: 'p1', tenant_id: 't1' },
  }),
}));

let mockStudentData: any = { id: 'stu-1' };
let mockStudentLoading = false;
let mockStudentError: any = null;
let mockGradesLoading = false;
let mockGradesError: any = null;

vi.mock('@tanstack/react-query', () => ({
  useQuery: (opts: any) => {
    if (opts.queryKey[0] === 'student-profile') {
      return { data: mockStudentData, isLoading: mockStudentLoading, error: mockStudentError };
    }
    if (opts.queryKey[0] === 'student-grades') {
      return { data: [], isLoading: mockGradesLoading, error: mockGradesError };
    }
    return { data: null, isLoading: false, error: null };
  },
}));

vi.mock('@/lib/api/grades', () => ({
  fetchStudentByProfileId: vi.fn(),
  fetchStudentGradeResults: vi.fn(),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
}));

vi.mock('@/components/grades/StudentStatsCard', () => ({
  StudentStatsCard: ({ studentId }: any) => <div data-testid="student-stats-card">Stats for {studentId}</div>,
}));

import StudentGrades from '@/pages/StudentGrades';

describe('StudentGrades page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStudentData = { id: 'stu-1' };
    mockStudentLoading = false;
    mockStudentError = null;
    mockGradesLoading = false;
    mockGradesError = null;
  });

  it('renders without crash with student data', () => {
    render(<StudentGrades />);
    expect(screen.getByText('My Grades')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<StudentGrades />);
    expect(screen.getByText('View your academic performance and statistics')).toBeInTheDocument();
  });

  it('shows loading spinner when student loading', () => {
    mockStudentLoading = true;
    render(<StudentGrades />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('shows error when student error occurs', () => {
    mockStudentError = new Error('Failed to load grades');
    render(<StudentGrades />);
    expect(screen.getByText('Failed to load grades')).toBeInTheDocument();
  });

  it('shows not found when student data is null', () => {
    mockStudentData = null;
    render(<StudentGrades />);
    expect(screen.getByText('Student profile not found')).toBeInTheDocument();
  });

  it('renders StudentStatsCard component', () => {
    render(<StudentGrades />);
    expect(screen.getByTestId('student-stats-card')).toBeInTheDocument();
  });

  it('shows loading when grades are loading', () => {
    mockGradesLoading = true;
    render(<StudentGrades />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });
});
