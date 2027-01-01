import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { GradeLevel, CreateGradeLevelInput } from '@/hooks/useGradeLevels';

const gl = vi.hoisted(() => ({
  gradeLevels: [] as GradeLevel[],
  isLoading: false,
  error: null as Error | null,
  isCreating: false,
  createGradeLevel: vi.fn(),
}));

vi.mock('@/hooks/useGradeLevels', () => ({
  useGradeLevels: () => ({
    gradeLevels: gl.gradeLevels,
    isLoading: gl.isLoading,
    error: gl.error,
    createGradeLevel: gl.createGradeLevel,
    isCreating: gl.isCreating,
  }),
}));

// The grant side (AS-GL4) has its own test; here a holder of one school.
vi.mock('@/hooks/useGradeLevelSetup', () => ({
  useGradeLevelSetup: () => ({
    canAdd: true,
    schools: [{ id: 'school-1', name: 'School 1' }],
    school: 'school-1',
    setSchool: vi.fn(),
    schoolsError: null,
    listSchool: 'school-1',
    intentFor: () => 'intent-1',
    settle: vi.fn(),
  }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import GradeLevelManagement from '@/pages/admin/GradeLevelManagement';

const grade = (id: string, name: string, code: string, level: number, education_level: string): GradeLevel => ({
  id, name, code, level, education_level, tenant_id: 't1', created_at: '2026-01-01', updated_at: '2026-01-01',
});

const renderIt = () => render(<MemoryRouter><GradeLevelManagement /></MemoryRouter>);

beforeEach(() => {
  gl.gradeLevels = [grade('g1', 'Grade 1', 'G1', 1, 'primary'), grade('g2', 'Form 1', 'F1', 9, 'secondary')];
  gl.isLoading = false;
  gl.error = null;
  gl.isCreating = false;
  gl.createGradeLevel.mockReset();
});

describe('GradeLevelManagement', () => {
  it('says "Not stated" for a level written from a level structure (BM-085)', () => {
    gl.gradeLevels = [{ ...grade('g3', 'Grade 3', 'G3', 3, 'primary'), education_level: null }];
    renderIt();
    const row = screen.getByRole('row', { name: /Grade 3/ });
    expect(within(row).getByText('Not stated')).toBeInTheDocument();
  });

  it('shows only a progress indicator while grade levels load', () => {
    gl.isLoading = true;
    renderIt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Grade Levels')).not.toBeInTheDocument();
  });

  it('shows the load-failure state instead of an empty table when the query errors', () => {
    gl.error = new Error('boom');
    renderIt();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No grade levels configured')).not.toBeInTheDocument();
  });

  it('shows the empty state when no grade levels are configured', () => {
    gl.gradeLevels = [];
    renderIt();
    expect(screen.getByText('No grade levels configured')).toBeInTheDocument();
    expect(screen.getByText('0 levels configured')).toBeInTheDocument();
  });

  it('lists each grade level row with code, level and education level', () => {
    renderIt();
    expect(screen.getByText('2 levels configured')).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /Form 1/ });
    expect(within(row).getByText('F1')).toBeInTheDocument();
    expect(within(row).getByText('9')).toBeInTheDocument();
    expect(within(row).getByText('secondary')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Grade 1/ })).toBeInTheDocument();
  });

  it('creates a grade level with the entered name and code only after both are filled', () => {
    renderIt();
    fireEvent.click(screen.getByRole('button', { name: 'Add Grade Level' }));
    const dialog = screen.getByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Add Grade Level' });
    expect(submit).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Grade 2' } });
    fireEvent.change(within(dialog).getByLabelText('Code'), { target: { value: 'G2' } });
    fireEvent.change(within(dialog).getByLabelText('Level Number'), { target: { value: '2' } });
    fireEvent.click(submit);

    const expected: CreateGradeLevelInput = { name: 'Grade 2', code: 'G2', level: 2, education_level: 'primary' };
    expect(gl.createGradeLevel).toHaveBeenCalledTimes(1);
    expect(gl.createGradeLevel).toHaveBeenCalledWith(
      { ...expected, organization_id: 'school-1', intent_id: 'intent-1' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });
});
