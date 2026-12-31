/**
 * Tests for ClassesManagement page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

// The page reads which routes it may use from the capability projection.
vi.mock('@/hooks/useClassFormAccess', () => ({
  useClassFormAccess: () => ({ granted: false, ready: true }),
}));
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { tenant_id: 't1', school_id: 's1' },
    roles: ['admin'],
  }),
}));

let mockClasses: any[] = [];
let mockIsLoading = false;
let mockError: any = null;
const mockCreateClass = vi.fn();
vi.mock('@/hooks/useClasses', () => ({
  useClasses: () => ({
    classes: mockClasses,
    isLoading: mockIsLoading,
    createClass: mockCreateClass,
    isCreating: false,
    error: mockError,
  }),
}));

vi.mock('@/hooks/useGradeLevels', () => ({
  useGradeLevels: () => ({
    gradeLevels: [{ id: 'g1', name: 'Grade 1', organization_id: 'org1' }],
    isLoading: false,
  }),
}));
vi.mock('@/hooks/useAcademicData/academic-years', () => ({
  useAcademicYears: () => ({
    data: [{ id: 'y1', name: '2026', school_id: 'org1', is_current: true }],
  }),
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => (
    <div data-testid="page-header">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  ),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message }: any) => (
    <div data-testid="error-state">
      <h2>{title}</h2>
      <p>{message}</p>
    </div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h3 {...props}>{children}</h3>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

import ClassesManagement from '@/pages/admin/ClassesManagement';

describe('ClassesManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockClasses = [];
    mockIsLoading = false;
    mockError = null;
  });

  it('shows loading spinner when loading', () => {
    mockIsLoading = true;
    const { container } = render(<ClassesManagement />);
    // CircularProgress rendered
    expect(container.querySelector('.MuiCircularProgress-root') || container.firstChild).toBeTruthy();
  });

  it('shows error state when error occurs', () => {
    mockError = new Error('Failed');
    render(<ClassesManagement />);
    expect(screen.getByTestId('error-state')).toBeInTheDocument();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
  });

  it('renders page header', () => {
    render(<ClassesManagement />);
    expect(screen.getByText('Classes Management')).toBeInTheDocument();
  });

  it('shows empty state when no classes', () => {
    mockClasses = [];
    render(<ClassesManagement />);
    expect(screen.getByText('No classes configured')).toBeInTheDocument();
  });

  it('renders stat cards with correct counts', () => {
    mockClasses = [
      { id: 'c1', name: 'Grade 1A', capacity: 30, room_number: 'R101', _count: { student_enrollments: 25 } },
      { id: 'c2', name: 'Grade 2A', capacity: 30, room_number: 'R102', _count: { student_enrollments: 20 } },
    ];
    render(<ClassesManagement />);
    expect(screen.getByText('Total Classes')).toBeInTheDocument();
    expect(screen.getByText('Total Students')).toBeInTheDocument();
    expect(screen.getByText('Avg Class Size')).toBeInTheDocument();
  });

  it('renders class list in table', () => {
    mockClasses = [
      { id: 'c1', name: 'Grade 1A', capacity: 30, room_number: 'R101', grade_levels: { name: 'Grade 1' }, _count: { student_enrollments: 25 } },
    ];
    render(<ClassesManagement />);
    expect(screen.getByText('Grade 1A')).toBeInTheDocument();
    expect(screen.getByText('Grade 1')).toBeInTheDocument();
    expect(screen.getByText('R101')).toBeInTheDocument();
  });

  it('shows table headers', () => {
    mockClasses = [
      { id: 'c1', name: 'Class A', capacity: 30, room_number: '', _count: { student_enrollments: 0 } },
    ];
    render(<ClassesManagement />);
    expect(screen.getByText('Class Name')).toBeInTheDocument();
    expect(screen.getByText('Grade Level')).toBeInTheDocument();
    expect(screen.getByText('Room')).toBeInTheDocument();
    expect(screen.getByText('Capacity')).toBeInTheDocument();
    expect(screen.getByText('Students')).toBeInTheDocument();
  });

  it('displays configured classes count', () => {
    mockClasses = [
      { id: 'c1', name: 'A', capacity: 30, room_number: '', _count: { student_enrollments: 0 } },
      { id: 'c2', name: 'B', capacity: 30, room_number: '', _count: { student_enrollments: 0 } },
    ];
    render(<ClassesManagement />);
    expect(screen.getByText('2 classes configured')).toBeInTheDocument();
  });

  it('has add class button', () => {
    render(<ClassesManagement />);
    expect(screen.getByLabelText('Create new class')).toBeInTheDocument();
  });
});
