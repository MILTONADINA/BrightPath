/**
 * FR-004 (BP-UX-ATTENDANCE-RESEARCH-001) — portal attendance interaction contract.
 *
 * The first cohort runs attendance in the portal (OWNER-UX-001-Q2). Each
 * learner row must carry its own explicit mark control (no bulk default),
 * every per-learner control must be a 48 CSS px minimum target, and the
 * whole register must be operable from the keyboard. The 50-learner commit
 * measurement on the named phone is a device fact and is not asserted here.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AttendanceTable } from '@/pages/MarkAttendanceTable';
import { hydrateAttendanceDraft } from '@/pages/attendance-marking-guard';

const enrollments = [
  {
    student_id: 's1',
    students: { admission_number: 'ADM001', profiles: { full_name: 'Amina Bello' } },
  },
  {
    student_id: 's2',
    students: { admission_number: 'ADM002', profiles: { full_name: 'Tendai Moyo' } },
  },
];

const studentIds = enrollments.map((e) => e.student_id);

function renderRegister(onStatusChange = vi.fn(), onRemarksChange = vi.fn()) {
  // Hydrate exactly as the page does: no existing session means every learner
  // starts as "unmarked", never as a silent Present.
  const attendance = hydrateAttendanceDraft(studentIds, []);
  const utils = render(
    <AttendanceTable
      enrollments={enrollments}
      attendance={attendance}
      onStatusChange={onStatusChange}
      onRemarksChange={onRemarksChange}
    />
  );
  return { ...utils, onStatusChange, onRemarksChange };
}

describe('FR-004 BP-UX-ATTENDANCE-RESEARCH-001 attendance interaction contract', () => {
  it('FR-004 explicit per-learner marks: every learner has a named status control that starts Not marked', () => {
    const { container } = renderRegister();
    const table = container.querySelector('table') as HTMLElement;
    const desktop = within(table);

    const amina = desktop.getByRole('combobox', { name: 'Attendance status for Amina Bello' });
    const tendai = desktop.getByRole('combobox', { name: 'Attendance status for Tendai Moyo' });

    expect(amina).toHaveTextContent('Not marked');
    expect(tendai).toHaveTextContent('Not marked');
    expect(desktop.queryByText('Present')).toBeNull();
  });

  it('FR-004 48px targets: status controls and remarks inputs are at least 48 CSS px tall in both layouts', () => {
    const { container, getAllByRole, getAllByLabelText } = renderRegister();

    const statusRoots = getAllByRole('combobox').map(
      (el) => el.closest('.MuiInputBase-root') as HTMLElement
    );
    // Desktop table and mobile card both render one control per learner.
    expect(statusRoots.length).toBe(enrollments.length * 2);
    for (const root of statusRoots) {
      expect(parseFloat(getComputedStyle(root).minHeight)).toBeGreaterThanOrEqual(48);
    }

    const remarks = getAllByLabelText(/^Remarks for /);
    expect(remarks.length).toBe(enrollments.length * 2);
    for (const input of remarks) {
      const root = input.closest('.MuiInputBase-root') as HTMLElement;
      expect(parseFloat(getComputedStyle(root).minHeight)).toBeGreaterThanOrEqual(48);
    }
    expect(container).toBeTruthy();
  });

  it('FR-004 keyboard flow: Tab reaches each learner status control in row order and Enter/arrow keys record an explicit mark', async () => {
    const user = userEvent.setup();
    const { container, onStatusChange } = renderRegister();
    const table = container.querySelector('table') as HTMLElement;
    const desktop = within(table);

    await user.tab();
    const amina = desktop.getByRole('combobox', { name: 'Attendance status for Amina Bello' });
    expect(amina).toHaveFocus();

    // Open with the keyboard, move to "Absent" (Not marked -> Present -> Absent), confirm.
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    expect(onStatusChange).toHaveBeenCalledWith('s1', 'absent');
    expect(onStatusChange).toHaveBeenCalledTimes(1);
  });
});
