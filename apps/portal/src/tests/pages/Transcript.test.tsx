/**
 * Tests for Transcript page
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

vi.mock('@/hooks/useStudents', () => ({
  useStudentIdByProfile: () => ({
    data: mockStudentData,
    isLoading: mockStudentLoading,
    error: mockStudentError,
  }),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
}));

vi.mock('@/components/students/StudentTranscript', () => ({
  StudentTranscript: ({ studentId }: any) => <div data-testid="student-transcript">Transcript for {studentId}</div>,
}));

import Transcript from '@/pages/Transcript';

describe('Transcript page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStudentData = { id: 'stu-1' };
    mockStudentLoading = false;
    mockStudentError = null;
  });

  it('renders without crash with student data', () => {
    render(<Transcript />);
    expect(screen.getByText('Academic Transcript')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<Transcript />);
    expect(screen.getByText('View your detailed academic history and performance')).toBeInTheDocument();
  });

  it('shows loading spinner when loading', () => {
    mockStudentLoading = true;
    render(<Transcript />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('shows error when student error occurs', () => {
    mockStudentError = new Error('Failed to load');
    render(<Transcript />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
  });

  it('shows not found when student data is null', () => {
    mockStudentData = null;
    render(<Transcript />);
    expect(screen.getByText('Student profile not found')).toBeInTheDocument();
  });

  it('renders StudentTranscript component', () => {
    render(<Transcript />);
    expect(screen.getByTestId('student-transcript')).toBeInTheDocument();
  });
});
