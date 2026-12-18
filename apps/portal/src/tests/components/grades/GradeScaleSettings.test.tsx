import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

const h = vi.hoisted(() => ({
  profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } as { id: string; tenant_id: string; school_id?: string },
  save: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: h.profile }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/api/grades', () => ({ saveGradeScaleSettings: h.save }));
vi.mock('sonner', () => ({ toast: { error: h.toastError, success: h.toastSuccess } }));

import { GradeScaleSettings } from '@/components/grades/GradeScaleSettings';

const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);

describe('GradeScaleSettings', () => {
  beforeEach(() => {
    h.profile = { id: 'u1', tenant_id: 't1', school_id: 's1' };
    h.save.mockReset();
    h.toastError.mockReset();
    h.toastSuccess.mockReset();
  });

  it('shows the configuration heading and one editable row per grade band', () => {
    render(<GradeScaleSettings />);
    expect(screen.getByText('Grading Scale Configuration')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(12);
    expect(screen.getByDisplayValue('Excellent')).toBeInTheDocument();
  });

  it('adds a blank row on "Add Grade"', () => {
    render(<GradeScaleSettings />);
    fireEvent.click(screen.getByRole('button', { name: /Add Grade/ }));
    expect(bodyRows()).toHaveLength(13);
  });

  it('saves the edited scale mapped to the API field names and confirms success', async () => {
    h.save.mockResolvedValue(undefined);
    render(<GradeScaleSettings />);
    fireEvent.change(screen.getByDisplayValue('Excellent'), { target: { value: 'Outstanding' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/ }));
    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalledWith('Grade scale saved successfully'));
    const payload = h.save.mock.calls[0][0];
    expect(payload).toHaveLength(12);
    expect(payload[0]).toEqual({ grade: 'A', min_score: 80, max_score: 100, points: 12, description: 'Outstanding', is_active: true });
  });

  it('reports a failed save with an error toast', async () => {
    h.save.mockRejectedValue(new Error('denied'));
    render(<GradeScaleSettings />);
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/ }));
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith('Failed to save grade scale'));
    expect(h.toastSuccess).not.toHaveBeenCalled();
  });

  it('refuses to save without school context and never calls the API', () => {
    h.profile = { id: 'u1', tenant_id: 't1' };
    render(<GradeScaleSettings />);
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/ }));
    expect(h.toastError).toHaveBeenCalledWith('School information not found');
    expect(h.save).not.toHaveBeenCalled();
  });
});
