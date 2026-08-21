import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

import { GradeEntryStudentRow } from '@/pages/teacher/GradeEntryStudentRow';

const makeEntry = (overrides = {}) => ({
  student_id: 's1',
  student_name: 'Alice Johnson',
  admission_number: 'ADM001',
  marks_obtained: '',
  remarks: '',
  is_modified: false,
  existing_grade_id: null,
  ...overrides,
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradeEntryStudentRow', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <GradeEntryStudentRow
        entry={makeEntry()}
        maxMarks={100}
        onScoreChange={vi.fn()}
        onRemarksChange={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders student name', () => {
    const { getByText } = wrap(
      <GradeEntryStudentRow
        entry={makeEntry()}
        maxMarks={100}
        onScoreChange={vi.fn()}
        onRemarksChange={vi.fn()}
      />
    );
    expect(getByText('Alice Johnson')).toBeTruthy();
  });

  it('renders admission number', () => {
    const { getByText } = wrap(
      <GradeEntryStudentRow
        entry={makeEntry()}
        maxMarks={100}
        onScoreChange={vi.fn()}
        onRemarksChange={vi.fn()}
      />
    );
    expect(getByText(/ADM001/)).toBeTruthy();
  });

  it('renders Marks label with max marks', () => {
    const { getByText } = wrap(
      <GradeEntryStudentRow
        entry={makeEntry()}
        maxMarks={50}
        onScoreChange={vi.fn()}
        onRemarksChange={vi.fn()}
      />
    );
    expect(getByText(/Marks \(Max 50\)/)).toBeTruthy();
  });

  it('shows error when marks exceed max', () => {
    const { getByText } = wrap(
      <GradeEntryStudentRow
        entry={makeEntry({ marks_obtained: '120' })}
        maxMarks={100}
        onScoreChange={vi.fn()}
        onRemarksChange={vi.fn()}
      />
    );
    expect(getByText(/Exceeds max marks/)).toBeTruthy();
  });

  it('calls onScoreChange when score input changes', () => {
    const onScoreChange = vi.fn();
    const { getAllByTestId } = wrap(
      <GradeEntryStudentRow
        entry={makeEntry()}
        maxMarks={100}
        onScoreChange={onScoreChange}
        onRemarksChange={vi.fn()}
      />
    );
    const inputs = getAllByTestId('input');
    fireEvent.change(inputs[0], { target: { value: '85' } });
    expect(onScoreChange).toHaveBeenCalledWith('s1', '85');
  });

  it('calls onRemarksChange when remarks input changes', () => {
    const onRemarksChange = vi.fn();
    const { getAllByTestId } = wrap(
      <GradeEntryStudentRow
        entry={makeEntry()}
        maxMarks={100}
        onScoreChange={vi.fn()}
        onRemarksChange={onRemarksChange}
      />
    );
    const inputs = getAllByTestId('input');
    // The remarks field maps to SaveGradesDto.grade -> grades.letter_grade,
    // which is @db.VarChar(5). The cap here (and the DTO's) was 8, so a 6-8
    // character grade passed the form AND validation and then aborted the whole
    // SERIALIZABLE upsert transaction with a bare 400. All three numbers must
    // agree, so the source slices to 5.
    fireEvent.change(inputs[1], { target: { value: 'Great work' } });
    expect(onRemarksChange).toHaveBeenCalledWith('s1', 'Great');
  });
});
