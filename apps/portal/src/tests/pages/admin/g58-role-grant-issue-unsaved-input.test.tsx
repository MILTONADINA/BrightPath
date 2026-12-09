import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import {
  ELSEWHERE_TEXT,
  LEAVE_PROBE_NAME,
  renderWithLeaveProbe,
} from '@/tests/components/unsaved-input/guarded-screen-harness';
import { GrantIssueDialog } from '@/pages/admin/role-grants/GrantIssueDialog';

const staff = [{ id: 'staff-1', display_name: 'Ada Staff' }];

/** A screen that owns the dialog's open state, as RoleGrantsPage does. */
function Screen({
  closeOnConfirm,
  onClose,
  onConfirm,
}: {
  closeOnConfirm: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <GrantIssueDialog
      open={open}
      staff={staff}
      schoolId="school-1"
      onClose={() => {
        onClose();
        setOpen(false);
      }}
      onConfirm={() => {
        onConfirm();
        if (closeOnConfirm) setOpen(false);
      }}
    />
  );
}

function renderDialog({ closeOnConfirm = false } = {}) {
  const onClose = vi.fn();
  const onConfirm = vi.fn();
  renderWithLeaveProbe(
    <Screen closeOnConfirm={closeOnConfirm} onClose={onClose} onConfirm={onConfirm} />
  );
  return { onClose, onConfirm };
}

/** The staff select is the first combobox; the Dialog renders no other select before it. */
function chooseStaff() {
  fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'staff-1' } });
}

describe('G5.8 unsaved input: role grant issue dialog', () => {
  it('a role choice alone is unsaved and Escape warns before closing', async () => {
    const { onClose } = renderDialog();
    fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: 'finance_preparer' } });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Leave this page?' })).toBeNull()
    );
    expect(screen.getAllByRole('combobox')[1]).toHaveValue('finance_preparer');
  });
  it('Cancel with a chosen staff member shows the dialog; Stay keeps the choice; Leave discards', async () => {
    const { onClose } = renderDialog();
    chooseStaff();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Leave this page?' })).toBeNull()
    );
    expect(screen.getAllByRole('combobox')[0]).toHaveValue('staff-1');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('Cancel with nothing chosen closes at once, with no warning', () => {
    const { onClose } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog', { name: 'Leave this page?' })).toBeNull();
  });

  it('a refused confirmation keeps the choice and the dialog open; Cancel still warns', async () => {
    const { onConfirm, onClose } = renderDialog({ closeOnConfirm: false });
    chooseStaff();
    fireEvent.change(document.querySelector('input[type="datetime-local"]') as HTMLInputElement, {
      target: { value: '2026-12-03T08:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm grant' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(screen.getAllByRole('combobox')[0]).toHaveValue('staff-1');
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
  });

  it('a saved grant closes the dialog, and navigation then does not warn', async () => {
    renderDialog({ closeOnConfirm: true });
    chooseStaff();
    fireEvent.change(document.querySelector('input[type="datetime-local"]') as HTMLInputElement, {
      target: { value: '2026-12-03T08:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm grant' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
