import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, min, max, step, ...props }: any) => (
    <input
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
      type={type}
      placeholder={placeholder}
      min={min}
      max={max}
      step={step}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table {...props}>{children}</table>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
}));

import { GradeTable } from '@/components/grades/GradeTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockEnrollments = [
  {
    student_id: 'stu-1',
    students: {
      profiles: { full_name: 'Alice Mwangi' },
      admission_number: 'STU001',
    },
  },
  {
    student_id: 'stu-2',
    students: {
      profiles: { full_name: 'Bob Odhiambo' },
      admission_number: 'STU002',
    },
  },
];

const mockGrades: Record<string, any> = {
  'stu-1': { score: 85, grade: 'A', remarks: 'Excellent' },
};

const defaultProps = {
  enrollments: mockEnrollments,
  grades: mockGrades,
  totalMarks: 100,
  passingMarks: 50,
  onScoreChange: vi.fn(),
  onRemarksChange: vi.fn(),
};

describe('GradeTable', () => {
  it('renders the card', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Enter Grades title', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByText('Enter Grades')).toBeTruthy();
  });

  it('shows description text', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByText(/Letter grades will be calculated automatically/)).toBeTruthy();
  });

  it('shows empty message when no enrollments', () => {
    wrap(<GradeTable {...defaultProps} enrollments={[]} />);
    expect(screen.getByText('No students enrolled in this class')).toBeTruthy();
  });

  it('shows empty message when enrollments is undefined', () => {
    wrap(<GradeTable {...defaultProps} enrollments={undefined} />);
    expect(screen.getByText('No students enrolled in this class')).toBeTruthy();
  });

  it('renders student names', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByText('Alice Mwangi')).toBeTruthy();
    expect(screen.getByText('Bob Odhiambo')).toBeTruthy();
  });

  it('renders admission numbers', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByText('STU001')).toBeTruthy();
    expect(screen.getByText('STU002')).toBeTruthy();
  });

  it('renders table column headers', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByText('Student')).toBeTruthy();
    expect(screen.getByText('Score')).toBeTruthy();
    expect(screen.getByText('Grade')).toBeTruthy();
    expect(screen.getByText('Remarks')).toBeTruthy();
  });

  it('renders score inputs for each student', () => {
    wrap(<GradeTable {...defaultProps} />);
    // two students means two number inputs
    const inputs = screen.getAllByDisplayValue('', { exact: false });
    expect(inputs.length).toBeGreaterThan(0);
  });

  it('shows existing grade badge', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByText('A')).toBeTruthy();
  });

  it('shows Pending for student without score', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByText('Pending')).toBeTruthy();
  });

  it('calls onScoreChange when score input changes', () => {
    const onScoreChange = vi.fn();
    wrap(<GradeTable {...defaultProps} onScoreChange={onScoreChange} />);
    const inputs = screen.getAllByDisplayValue('');
    fireEvent.change(inputs[0], { target: { value: '75' } });
    expect(onScoreChange).toHaveBeenCalled();
  });

  it('calls onRemarksChange when remarks input changes', () => {
    const onRemarksChange = vi.fn();
    wrap(<GradeTable {...defaultProps} onRemarksChange={onRemarksChange} />);
    const remarksInputs = screen.getAllByPlaceholderText(/Good, Excellent/);
    fireEvent.change(remarksInputs[0], { target: { value: 'Great work' } });
    expect(onRemarksChange).toHaveBeenCalled();
  });

  it('renders row indices', () => {
    wrap(<GradeTable {...defaultProps} />);
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });
});
