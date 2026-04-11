import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => false }),
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/api/exams', () => ({
  AssessmentCompletion: {},
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/icons-material/Cancel', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/People', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span /> }));

import { CompletenessTable } from '@/pages/exam/CompletenessTable';
import type { AssessmentCompletion } from '@/lib/api/exams';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const completeItem: AssessmentCompletion = {
  assessment_name: 'Mid-Term Exam',
  assessment_type: 'exam',
  class_name: 'Form 2A',
  subject_name: 'Mathematics',
  total_students: 30,
  graded_students: 30,
  completion_rate: 100,
  is_complete: true,
} as AssessmentCompletion;

const partialItem: AssessmentCompletion = {
  assessment_name: 'Quiz 1',
  assessment_type: 'quiz',
  class_name: 'Form 3B',
  subject_name: 'Science',
  total_students: 25,
  graded_students: 15,
  completion_rate: 60,
  is_complete: false,
} as AssessmentCompletion;

const missingItem: AssessmentCompletion = {
  assessment_name: 'Assignment 1',
  assessment_type: 'assignment',
  class_name: 'Form 1C',
  subject_name: 'English',
  total_students: 20,
  graded_students: 5,
  completion_rate: 25,
  is_complete: false,
} as AssessmentCompletion;

describe('CompletenessTable', () => {
  const onViewMissing = vi.fn();

  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing', () => {
    render(<CompletenessTable filteredData={[]} onViewMissing={onViewMissing} />, { wrapper: Wrapper });
    expect(screen.getByText('Grade Entry Status')).toBeTruthy();
  });

  it('shows alert when filteredData is empty', () => {
    render(<CompletenessTable filteredData={[]} onViewMissing={onViewMissing} />, { wrapper: Wrapper });
    expect(screen.getByTestId('alert')).toBeTruthy();
    expect(screen.getByText(/No grade data found/)).toBeTruthy();
  });

  it('renders table when data present', () => {
    render(
      <CompletenessTable filteredData={[completeItem]} onViewMissing={onViewMissing} />,
      { wrapper: Wrapper }
    );
    expect(screen.getByText('Mid-Term Exam')).toBeTruthy();
    expect(screen.getByText('Form 2A')).toBeTruthy();
    expect(screen.getByText('Mathematics')).toBeTruthy();
  });

  it('shows Complete badge for fully graded item', () => {
    render(
      <CompletenessTable filteredData={[completeItem]} onViewMissing={onViewMissing} />,
      { wrapper: Wrapper }
    );
    expect(screen.getByText('Complete')).toBeTruthy();
  });

  it('shows Partial badge for 50%+ completion', () => {
    render(
      <CompletenessTable filteredData={[partialItem]} onViewMissing={onViewMissing} />,
      { wrapper: Wrapper }
    );
    expect(screen.getByText('Partial')).toBeTruthy();
  });

  it('shows Missing badge for low completion', () => {
    render(
      <CompletenessTable filteredData={[missingItem]} onViewMissing={onViewMissing} />,
      { wrapper: Wrapper }
    );
    expect(screen.getByText('Missing')).toBeTruthy();
  });

  it('shows View Missing button for incomplete items', () => {
    render(
      <CompletenessTable filteredData={[partialItem]} onViewMissing={onViewMissing} />,
      { wrapper: Wrapper }
    );
    expect(screen.getByText('View Missing')).toBeTruthy();
  });

  it('does not show View Missing button for complete items', () => {
    render(
      <CompletenessTable filteredData={[completeItem]} onViewMissing={onViewMissing} />,
      { wrapper: Wrapper }
    );
    expect(screen.queryByText('View Missing')).toBeNull();
  });

  it('calls onViewMissing when button clicked', () => {
    render(
      <CompletenessTable filteredData={[partialItem]} onViewMissing={onViewMissing} />,
      { wrapper: Wrapper }
    );
    screen.getByText('View Missing').click();
    expect(onViewMissing).toHaveBeenCalledWith(partialItem);
  });

  it('renders progress bars', () => {
    render(
      <CompletenessTable filteredData={[completeItem, partialItem]} onViewMissing={onViewMissing} />,
      { wrapper: Wrapper }
    );
    const progresses = screen.getAllByTestId('progress');
    expect(progresses.length).toBe(2);
  });
});
