/**
 * Feature 40 FR-008 (BP-UX-EFFECT-CONFIRMATION-001): a destructive confirmation
 * binds the exact subject and effect, its exact-literal check works with the
 * keyboard only, and a confirmation for one subject cannot commit another.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { DestructiveConfirmationDialog } from '@/components/ux/DestructiveConfirmationDialog';
import { studentSubjectLabel } from '@/pages/students/useStudentBatchActions';

vi.mock('@/hooks/useExport', () => ({ useExport: () => ({ exportToCSV: vi.fn() }) }));
vi.mock('@/hooks/useStudents', () => ({ useDeleteStudent: () => ({ mutateAsync: vi.fn() }) }));

function renderDialog(overrides: Partial<ComponentProps<typeof DestructiveConfirmationDialog>> = {}) {
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  const utils = render(
    <DestructiveConfirmationDialog
      open
      subjectLabel="2 students: Amina Okafor, Tesfaye"
      effectLabel="Delete student records"
      onClose={vi.fn()}
      onConfirm={onConfirm}
      {...overrides}
    />,
  );
  return { ...utils, onConfirm };
}

describe('FR-008 destructive confirmation on portal screens', () => {
  it('shows the exact subject and effect and needs the exact literal (case-sensitive)', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderDialog();
    expect(screen.getByText('2 students: Amina Okafor, Tesfaye')).toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: /Confirm: Delete student records/ });
    expect(confirm).toBeDisabled();
    const literal = screen.getByLabelText(/Type DELETE to confirm/);
    await user.type(literal, 'delete');
    expect(confirm).toBeDisabled();
    await user.clear(literal);
    await user.type(literal, 'DELETE');
    expect(confirm).toBeEnabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('completes with the keyboard only and sends no digest (no preview endpoint yet)', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderDialog();
    await user.keyboard('DELETE{Enter}');
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm.mock.calls[0]).toEqual([]);
  });

  it('a typed confirmation for one subject is cleared when the subject changes', async () => {
    const user = userEvent.setup();
    const { rerender, onConfirm } = renderDialog();
    await user.keyboard('DELETE');
    rerender(
      <DestructiveConfirmationDialog
        open
        subjectLabel="3 students: Amina Okafor, Tesfaye, Kwame Mensah"
        effectLabel="Delete student records"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByLabelText(/Type DELETE to confirm/)).toHaveValue('');
    expect(screen.getByRole('button', { name: /Confirm: Delete student records/ })).toBeDisabled();
  });

  it('the literal field is never an autofill target', () => {
    renderDialog();
    expect(screen.getByLabelText(/Type DELETE to confirm/)).toHaveAttribute('autocomplete', 'off');
  });

  it('the student subject label names every selected student, single-part names included', () => {
    const label = studentSubjectLabel(
      [
        { id: 'a', first_name: 'Amina', last_name: 'Okafor' },
        { id: 'b', first_name: 'Tesfaye', last_name: '' },
        { id: 'c', first_name: 'Not', last_name: 'Selected' },
      ],
      ['a', 'b'],
    );
    expect(label).toBe('2 students: Amina Okafor, Tesfaye');
  });
});
