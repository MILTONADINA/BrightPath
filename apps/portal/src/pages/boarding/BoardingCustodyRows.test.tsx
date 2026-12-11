/**
 * Feature 06 D4 rows proven on the custody screens that hold them: occupancy
 * and roll call. The boarding dashboard links to these screens.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { OccupancyTable } from '@/components/boarding/custody/OccupancyTable';
import { RollCallRoster } from '@/components/boarding/custody/RollCallRoster';
import { toRollCallStatus } from '@/lib/api/boarding/roll-calls';
import { ReturnForm } from '@/components/boarding/transitions/ReturnForm';
import { isOverdueNotArrived } from '@/components/boarding/transitions/format';
import { LeaveList } from '@/components/boarding/transitions/LeaveList';
import type { LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';

// The status shown is the chip; buttons and the observed column are other text.
const CHIP = '.MuiChip-label';

const occupancyRows = [
  // Placed only: a bed allocation, no observation.
  {
    bed_allocation_id: 'b1',
    learner_id: 'l-placed',
    physical_state: 'NOT_RECORDED',
    location: null,
    observed_at: null,
    observed_by: null,
  },
  // Granted leave is a permission, not an observation of absence.
  {
    bed_allocation_id: 'b2',
    learner_id: 'l-leave',
    physical_state: 'ON_LEAVE',
    location: null,
    observed_at: null,
    observed_by: null,
  },
  // A placement value is not presence either.
  {
    bed_allocation_id: 'b3',
    learner_id: 'l-bed',
    physical_state: 'PLACED',
    location: null,
    observed_at: null,
    observed_by: null,
  },
  // Only a recorded observation shows a physical state.
  {
    bed_allocation_id: 'b4',
    learner_id: 'l-seen',
    physical_state: 'PRESENT',
    location: 'Room 4',
    observed_at: '2026-12-11T06:00:00Z',
    observed_by: 'u1',
  },
];

vi.mock('@/hooks/useBoarding/use-occupancy', () => ({
  useDormitoryOccupancy: () => ({
    isLoading: false,
    error: null,
    data: { pages: [{ rows: occupancyRows }] },
    hasNextPage: false,
    isFetchingNextPage: false,
    refetch: vi.fn(),
    fetchNextPage: vi.fn(),
  }),
  usePlacedLearnerNames: () => ({ data: new Map<string, string>() }),
}));

const leaveRows: LeaveRequestRow[] = [];
vi.mock('@/hooks/useBoarding/use-leave-decision', () => ({
  useLeaveRequestsPage: () => ({
    isPending: false,
    isError: false,
    error: null,
    data: { rows: leaveRows, nextCursor: null },
    refetch: vi.fn(),
  }),
}));

vi.mock('@/hooks/useBoarding/use-transitions', () => ({
  useRecordReturn: () => ({ isPending: false, mutate: vi.fn() }),
}));

describe('BPA-BOARDING D4', () => {
  it('BP-BOARDING-OCCUPANCY-AC-001: Occupancy: a placement or granted leave cannot prove presence/absence', () => {
    render(<OccupancyTable dormitoryId="d1" online />);
    for (const id of ['l-placed', 'l-leave', 'l-bed']) {
      const row = screen.getByTestId(`occupancy-row-${id}`);
      expect(within(row).getByText('Not recorded', { selector: CHIP })).toBeInTheDocument();
      expect(within(row).queryByText(/Present|Absent/, { selector: CHIP })).not.toBeInTheDocument();
    }
    const seen = screen.getByTestId('occupancy-row-l-seen');
    expect(within(seen).getByText('Present (observed)', { selector: CHIP })).toBeInTheDocument();
  });

  it('BP-BOARDING-ROLL-CALL-AC-001: Roll call: unmarked learners never default to present or misconduct', () => {
    // Statuses as they arrive from the server: missing, null or unknown values.
    const lines = [undefined, null, 'PRESENT', 'ABSCONDED'].map((raw, i) => ({
      learnerId: `l${i}`,
      label: `Learner ${i}`,
      status: toRollCallStatus(raw),
    }));
    render(<RollCallRoster lines={lines} disabled={false} onMark={vi.fn()} />);
    for (const line of lines) {
      const item = screen.getByTestId(`roster-${line.learnerId}`);
      expect(line.status).toBe('UNMARKED');
      expect(within(item).getByText('Unmarked', { selector: CHIP })).toBeInTheDocument();
      expect(
        within(item).queryByText(/Present|Not seen/, { selector: CHIP })
      ).not.toBeInTheDocument();
      expect(within(item).queryByText(/abscond|misconduct|truant/i)).not.toBeInTheDocument();
    }
  });
});

const departedLeave = {
  id: 'lv1',
  student_id: 's1',
  requested_by: 'u1',
  leave_start: '2026-12-01T08:00:00Z',
  leave_end: '2026-12-02T17:00:00Z',
  reason: 'Family visit',
  destination: null,
  status: 'departed',
  approved_by: 'u2',
  approved_at: '2026-11-30T08:00:00Z',
  rejection_reason: null,
  sign_out_time: '2026-12-01T08:05:00Z',
  sign_in_time: null,
  custody_reviewed_at: null,
  appeal_reason: null,
  appealed_at: null,
} as LeaveRequestRow;

describe('BPA-BOARDING D4', () => {
  it('BP-BOARDING-RETURN-AC-001: Return: expected return time is not observed arrival', () => {
    render(<ReturnForm leave={departedLeave} online />);
    // The arrival field starts empty; the expected return is never copied into it.
    expect(screen.getByLabelText(/Arrived at \(observed\)/)).toHaveValue('');
    expect(screen.getByTestId('expected-return')).toHaveTextContent(
      'Expected return (not an arrival)'
    );
    // Past the expected return with no recorded arrival: overdue, not arrived.
    expect(screen.getByTestId('overdue-notice')).toBeInTheDocument();
    expect(isOverdueNotArrived(departedLeave)).toBe(true);
    // Only a recorded sign-in time ends the overdue state.
    expect(isOverdueNotArrived({ ...departedLeave, sign_in_time: '2026-12-02T18:00:00Z' })).toBe(
      false
    );
  });
});

describe('BPA-BOARDING D4', () => {
  it('BP-BOARDING-CUSTODY-AC-001: Boarding custody control: approve leave without marking departure/return', () => {
    // Approved, past its expected return, but no sign-out or sign-in recorded.
    leaveRows.splice(0, leaveRows.length, {
      ...departedLeave,
      id: 'lv2',
      status: 'approved',
      sign_out_time: null,
      sign_in_time: null,
    } as LeaveRequestRow);
    render(
      <LeaveList statuses={['approved']} selectedId={null} onOpen={vi.fn()} emptyTitle="None" />
    );
    const table = screen.getByRole('table', { name: 'Leave requests' });
    const chips = Array.from(table.querySelectorAll(CHIP)).map((c) => c.textContent);
    // Approval is a permission: it is shown as not departed, never departed,
    // returned or overdue.
    expect(chips).toEqual(['Approved, not departed']);
    expect(within(table).queryByTestId('overdue-not-arrived')).toBeNull();
  });
});
