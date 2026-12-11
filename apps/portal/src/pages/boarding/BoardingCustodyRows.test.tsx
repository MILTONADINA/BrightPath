/**
 * Feature 06 D4 rows proven on the custody screens that hold them: occupancy
 * and roll call. The boarding dashboard links to these screens.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { OccupancyTable } from '@/components/boarding/custody/OccupancyTable';
import { RollCallRoster } from '@/components/boarding/custody/RollCallRoster';
import { toRollCallStatus } from '@/lib/api/boarding/roll-calls';

// The status shown is the chip; buttons and the observed column are other text.
const CHIP = '.MuiChip-label';

const occupancyRows = [
  // Placed only: a bed allocation, no observation.
  { bed_allocation_id: 'b1', learner_id: 'l-placed', physical_state: 'NOT_RECORDED', location: null, observed_at: null, observed_by: null },
  // Granted leave is a permission, not an observation of absence.
  { bed_allocation_id: 'b2', learner_id: 'l-leave', physical_state: 'ON_LEAVE', location: null, observed_at: null, observed_by: null },
  // A placement value is not presence either.
  { bed_allocation_id: 'b3', learner_id: 'l-bed', physical_state: 'PLACED', location: null, observed_at: null, observed_by: null },
  // Only a recorded observation shows a physical state.
  { bed_allocation_id: 'b4', learner_id: 'l-seen', physical_state: 'PRESENT', location: 'Room 4', observed_at: '2026-12-11T06:00:00Z', observed_by: 'u1' },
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
      expect(within(item).queryByText(/Present|Not seen/, { selector: CHIP })).not.toBeInTheDocument();
      expect(within(item).queryByText(/abscond|misconduct|truant/i)).not.toBeInTheDocument();
    }
  });
});
