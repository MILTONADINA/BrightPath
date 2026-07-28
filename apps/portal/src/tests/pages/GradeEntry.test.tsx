/**
 * Tests for GradeEntry page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { tenant_id: 't1', school_id: 's1' },
    roles: ['teacher'],
  }),
}));

let mockTimetableData: any = undefined;
let mockTimetableLoading = false;
vi.mock('@/hooks/useTimetable', () => ({
  useTeacherTimetable: () => ({
    data: mockTimetableData,
    isLoading: mockTimetableLoading,
  }),
}));

let mockQueryResults: Record<string, any> = {};
let mockSelectOnValueChange: ((value: string) => void) | undefined;
vi.mock('@tanstack/react-query', () => ({
  useQuery: (opts: any) => {
    const key = opts.queryKey?.[0];
    return mockQueryResults[key] || { data: undefined, isLoading: false, error: null };
  },
}));

vi.mock('@/lib/api/teacher-portal', () => ({
  teacherPortalService: {
    getCurrentTerm: vi.fn(),
    getTermAssessments: vi.fn(),
    getGradeCountsByAssessment: vi.fn(),
    getClassStudentCount: vi.fn(),
  },
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => (
    <div data-testid="page-header">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  ),
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h3 {...props}>{children}</h3>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => {
    mockSelectOnValueChange = onValueChange;
    return <div>{children}</div>;
  },
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => (
    <button type="button" onClick={() => mockSelectOnValueChange?.(value)}>
      {children}
    </button>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('./GradeEntryStatusCard', () => ({
  GradeEntryStatusCard: () => <div data-testid="grade-status-card">GradeEntryStatusCard</div>,
}));

import GradeEntry from '@/pages/teacher/GradeEntry';

describe('GradeEntry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTimetableData = undefined;
    mockTimetableLoading = false;
    mockQueryResults = {};
    mockSelectOnValueChange = undefined;
  });

  it('shows loading spinner when timetable is loading', () => {
    mockTimetableLoading = true;
    render(<GradeEntry />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('shows no classes message when no timetable entries', () => {
    mockTimetableData = [];
    render(<GradeEntry />);
    expect(screen.getByText('Grade Entry')).toBeInTheDocument();
    expect(screen.getByText(/No classes assigned/)).toBeInTheDocument();
  });

  it('derives the class selector from the backend timetable relation shape', () => {
    mockTimetableData = [
      {
        class_section_id: 'c1',
        class_sections: { id: 'c1', name: 'Grade 1A' },
        subject_id: 's1',
        subjects: { id: 's1', name: 'Math', code: 'MTH' },
      },
    ];
    render(<GradeEntry />);
    expect(screen.getByText(/Select Class/)).toBeInTheDocument();
    expect(screen.getByText(/Grade 1A - MTH Math/)).toBeInTheDocument();
    expect(screen.queryByText(/No classes assigned/)).not.toBeInTheDocument();
  });

  it('selects a class and subject whose identifiers are UUIDs', () => {
    const classId = '11111111-1111-4111-8111-111111111111';
    const subjectId = '22222222-2222-4222-8222-222222222222';
    mockTimetableData = [
      {
        class_section_id: classId,
        class_sections: { id: classId, name: 'Grade 1A' },
        subject_id: subjectId,
        subjects: { id: subjectId, name: 'Math', code: 'MTH' },
      },
    ];
    mockQueryResults['term-assessments'] = {
      data: [{ id: 'assessment-1', name: 'Term Exam', max_marks: 100 }],
      isLoading: false,
      error: null,
    };

    render(<GradeEntry />);
    fireEvent.click(screen.getByRole('button', { name: /Grade 1A - MTH Math/ }));

    expect(screen.queryByText('Select Assessment')).not.toBeNull();
    expect(screen.queryByText('Choose an assessment to enter grades for Grade 1A')).not.toBeNull();
  });

  it('renders page header with correct title', () => {
    mockTimetableData = [
      {
        class_section_id: 'c1',
        class_sections: { id: 'c1', name: 'Grade 1A' },
        subject_id: 's1',
        subjects: { id: 's1', name: 'Math', code: 'MTH' },
      },
    ];
    render(<GradeEntry />);
    expect(screen.getByText('Grade Entry')).toBeInTheDocument();
    expect(screen.getByText('Enter and edit marks for your classes')).toBeInTheDocument();
  });

  it('shows assessment loading state', () => {
    mockTimetableLoading = false;
    mockQueryResults['term-assessments'] = { data: undefined, isLoading: true, error: null };
    // Even with assessments loading, if timetable is also loading it shows spinner
    mockTimetableLoading = true;
    render(<GradeEntry />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('renders without crashing with empty timetable data', () => {
    mockTimetableData = [];
    const { container } = render(<GradeEntry />);
    expect(container).toBeTruthy();
  });
});
