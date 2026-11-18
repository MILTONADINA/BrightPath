import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { GraderAttemptTable } from './GraderAttemptTable';
import type { JourneyGraderAttempt } from '@/hooks/queries/useLmsAssignmentJourney';

const base: JourneyGraderAttempt = {
  attemptId: '00000000-0000-4000-8000-00000000000c',
  attemptNo: 2,
  versionId: '00000000-0000-4000-8000-00000000000a',
  versionNo: 3,
  maxScore: '20.00',
  outcome: 'COMMITTED',
  receiptAt: '2026-11-02T10:00:00.000Z',
  lateness: 'WITHIN_EXTENSION',
  files: [{ fileId: 'f1', state: 'SCANNING' }],
  latestResultId: null,
  latestResultVersion: null,
  learner: { studentRef: '00000000-0000-4000-8000-000000000008', displayName: 'Amina Okoro' },
};

describe('US-64.3 grader attempt table (journey attempt list)', () => {
  it('addresses marking by the journey attempt id and shows attempt, version and outcome', () => {
    const onMark = vi.fn();
    render(<GraderAttemptTable rows={[base]} onMark={onMark} onHistory={vi.fn()} />);
    expect(screen.getByText('Amina Okoro')).toBeInTheDocument();
    expect(screen.getByText(/#2 · version 3/)).toBeInTheDocument();
    expect(screen.getByText('Not marked')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mark Amina Okoro' }));
    expect(onMark).toHaveBeenCalledWith(base);
  });

  it('keeps history disabled until a result version exists', () => {
    const onHistory = vi.fn();
    const { rerender } = render(<GraderAttemptTable rows={[base]} onMark={vi.fn()} onHistory={onHistory} />);
    expect(screen.getByRole('button', { name: 'Result history for Amina Okoro' })).toBeDisabled();
    const marked = { ...base, latestResultId: '00000000-0000-4000-8000-00000000000d', latestResultVersion: 4 };
    rerender(<GraderAttemptTable rows={[marked]} onMark={vi.fn()} onHistory={onHistory} />);
    expect(screen.getByText('Version 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Result history for Amina Okoro' }));
    expect(onHistory).toHaveBeenCalledWith(marked);
  });

  it('never renders the opaque learner reference and never shows a non-committed attempt as submitted', () => {
    render(<GraderAttemptTable rows={[{ ...base, outcome: 'INDETERMINATE' }]} onMark={vi.fn()} onHistory={vi.fn()} />);
    expect(screen.queryByText(base.learner.studentRef)).toBeNull();
    expect(screen.queryByText('Submitted')).toBeNull();
    expect(screen.getByLabelText(/Outcome: Unknown/)).toBeInTheDocument();
  });
});
