import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// The tab's schedule table, stats and conflict card are currently hard-coded
// sample data (a recorded product defect). These tests deliberately assert only
// the behaviour that must survive the fix: the heading and the create flow.
vi.mock('@/components/exams/ExamScheduleDialog', () => ({
  CreateExamScheduleDialog: ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) =>
    open ? (
      <div role="dialog" aria-label="Create exam schedule">
        <button type="button" onClick={() => onOpenChange(false)}>Close dialog</button>
      </div>
    ) : null,
}));

import { ExamSchedulingTab } from '@/components/exams/ExamSchedulingTab';

describe('ExamSchedulingTab', () => {
  it('renders the level-2 Exam Scheduling heading with its description and the schedule table headers', () => {
    render(<ExamSchedulingTab />);
    expect(screen.getByRole('heading', { level: 2, name: 'Exam Scheduling' })).toBeInTheDocument();
    expect(screen.getByText('Schedule and manage examination timetables')).toBeInTheDocument();
    ['Subject', 'Class', 'Date', 'Time', 'Duration', 'Room', 'Invigilator', 'Status', 'Actions'].forEach((h) =>
      expect(screen.getByRole('columnheader', { name: h })).toBeInTheDocument(),
    );
  });

  it('keeps the create dialog closed until Schedule Exam is pressed, then opens it', () => {
    render(<ExamSchedulingTab />);
    expect(screen.queryByRole('dialog', { name: 'Create exam schedule' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule Exam' }));
    expect(screen.getByRole('dialog', { name: 'Create exam schedule' })).toBeInTheDocument();
  });

  it('closes the create dialog when the dialog reports it was dismissed', () => {
    render(<ExamSchedulingTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Schedule Exam' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog', { name: 'Create exam schedule' })).toBeNull();
  });
});
