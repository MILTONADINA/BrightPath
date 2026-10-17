import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { Assessment } from '@/lib/api/grades';

const state = vi.hoisted(() => {
  const assessment: Assessment = {
    id: 'assessment-1', tenant_id: 'tenant-1', name: 'Midterm', type: 'exam',
    weight: 1, max_marks: 60, passing_marks: 30, status: 'draft',
    classes: { name: 'Class 6' }, created_at: '', updated_at: '',
  };
  return { assessment, save: vi.fn(), stats: vi.fn(), table: vi.fn(), importDialog: vi.fn() };
});

vi.mock('react-router-dom', () => ({
  useParams: () => ({ assessmentId: 'assessment-1' }), useNavigate: () => vi.fn(),
}));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: [] }) }));
vi.mock('@/lib/api/grades', () => ({ fetchEffectiveGradeScale: vi.fn() }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/grades/GradeEntryForm', () => ({ GradeEntryForm: () => null }));
vi.mock('@/components/grades/GradeStats', () => ({ GradeStats: (props: object) => { state.stats(props); return null; } }));
vi.mock('@/components/grades/GradeTable', () => ({ GradeTable: (props: object) => { state.table(props); return null; } }));
vi.mock('@/components/grades/GradeImportDialog', () => ({ GradeImportDialog: (props: object) => { state.importDialog(props); return null; } }));
vi.mock('@/hooks/useGradeEntry', () => ({ useGradeEntry: () => ({
  assessment: state.assessment, assessmentLoading: false, gradesLoading: false,
  enrollmentsLoading: false, enrollments: [], existingGrades: [], stats: undefined,
  grades: {}, students: [], isOnline: true, pendingCount: 0, importDialogOpen: false,
  setImportDialogOpen: vi.fn(), bulkUpsertMutation: { isPending: false },
  updateStatusMutation: { isPending: false }, handleScoreChange: vi.fn(),
  handleRemarksChange: vi.fn(), handleSaveGrades: state.save,
  handleImportSuccess: vi.fn(), handleExport: vi.fn(), isExporting: false,
}) }));

import GradeEntry from '@/pages/GradeEntry';

beforeEach(() => { vi.clearAllMocks(); state.assessment.status = 'draft'; });

describe('grade entry backend fields', () => {
  it('uses classes.name and max_marks for display, entry and import', () => {
    render(<GradeEntry />);
    expect(screen.getByText('Class 6 - General')).toBeTruthy();
    for (const consumer of [state.stats, state.table, state.importDialog]) {
      expect(consumer).toHaveBeenCalledWith(expect.objectContaining({ totalMarks: 60, passingMarks: 30 }));
    }
  });

  it('submits a draft assessment using the backend status field', () => {
    render(<GradeEntry />);
    fireEvent.click(screen.getByRole('button', { name: 'Submit for Verification' }));
    expect(state.save).toHaveBeenCalledWith(true);
  });

  it('does not offer draft submission for a submitted assessment', () => {
    state.assessment.status = 'submitted';
    render(<GradeEntry />);
    expect(screen.queryByRole('button', { name: 'Submit for Verification' })).toBeNull();
  });
});
