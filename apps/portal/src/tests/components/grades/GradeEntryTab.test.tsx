import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

type AssessmentRow = {
  id: string;
  name: string;
  type: string;
  classes?: { name: string } | null;
  subjects?: { code: string } | null;
};

const h = vi.hoisted(() => ({
  state: { data: undefined as AssessmentRow[] | undefined, isLoading: false, error: null as Error | null },
  refetch: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => h.navigate }));

vi.mock('@/hooks/useGrades', () => ({
  useAssessments: () => ({ ...h.state, refetch: h.refetch }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <button data-testid="assessments-error" onClick={retry}>{title}</button>
  ),
}));

import { GradeEntryTab } from '@/components/grades/GradeEntryTab';

describe('GradeEntryTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.state = { data: undefined, isLoading: false, error: null };
  });

  it('shows the Grade Entry card and a loading status while assessments load, with Enter Grades disabled', () => {
    h.state = { data: undefined, isLoading: true, error: null };
    render(<GradeEntryTab />);
    expect(screen.getByText('Grade Entry')).toBeInTheDocument();
    expect(screen.getByText('Select an assessment to enter or edit student grades')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading assessments…');
    expect(screen.getByRole('button', { name: /Enter Grades/ })).toBeDisabled();
  });

  it('shows a retryable "Assessments unavailable" error when the assessments read fails', () => {
    h.state = { data: undefined, isLoading: false, error: new Error('offline') };
    render(<GradeEntryTab />);
    const err = screen.getByTestId('assessments-error');
    expect(err).toHaveTextContent('Assessments unavailable');
    fireEvent.click(err);
    expect(h.refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('No Assessments Available')).toBeNull();
  });

  it('shows the empty state when there are no assessments', () => {
    h.state = { data: [], isLoading: false, error: null };
    render(<GradeEntryTab />);
    expect(screen.getByRole('heading', { name: 'No Assessments Available' })).toBeInTheDocument();
    expect(screen.getByText('Create an assessment first in the Assessments tab')).toBeInTheDocument();
  });

  it('prompts to select an assessment when assessments exist and none is selected, without navigating', () => {
    h.state = {
      data: [{ id: 'a1', name: 'Midterm Math', type: 'midterm', classes: { name: 'Grade 7A' }, subjects: { code: 'MTH' } }],
      isLoading: false,
      error: null,
    };
    render(<GradeEntryTab />);
    expect(screen.getByText('Select an assessment to begin entering grades')).toBeInTheDocument();
    const enter = screen.getByRole('button', { name: /Enter Grades/ });
    expect(enter).toBeDisabled();
    fireEvent.click(enter);
    expect(h.navigate).not.toHaveBeenCalled();
  });
});
