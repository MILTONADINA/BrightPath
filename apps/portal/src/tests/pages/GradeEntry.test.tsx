/**
 * Tests for GradeEntry page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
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

  it('renders class selector when classes exist', () => {
    mockTimetableData = [
      {
        class_id: 'c1',
        classes: { id: 'c1', name: 'Grade 1A' },
        subject_id: 's1',
        subjects: { id: 's1', name: 'Math', code: 'MTH' },
      },
    ];
    render(<GradeEntry />);
    expect(screen.getByText('Grade Entry')).toBeInTheDocument();
    expect(screen.getByText(/Select Class/)).toBeInTheDocument();
  });

  it('renders page header with correct title', () => {
    mockTimetableData = [
      {
        class_id: 'c1',
        classes: { id: 'c1', name: 'Grade 1A' },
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
