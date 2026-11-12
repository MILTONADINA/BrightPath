/**
 * FR-013 (INV-TRUTH-015, INV-SEC-005) — an unknown or unrecorded physical
 * state is displayed as "Not recorded", never present, absent or at home; and
 * error displays carry no welfare, health, conduct or contact content.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PhysicalStateChip, RollCallStatusChip } from '@/components/boarding/custody/CustodyStatusChips';
import { CustodyErrorRetry } from '@/components/boarding/custody/CustodyStates';
import { toDisplayPhysicalState, toOccupancyRow } from '@/lib/api/boarding/occupancy';
import { toRollCallStatus } from '@/lib/api/boarding/roll-calls';
import { formatObservedAt } from '@/components/boarding/custody/custody-messages';
import { LEARNER_A } from './custody-test-utils';

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe('FR-013 unknown is never a fact', () => {
  it.each([undefined, null, '', 'AT_HOME', 'present', 'UNKNOWN', 42])(
    'maps %s to NOT_RECORDED',
    (value) => {
      expect(toDisplayPhysicalState(value)).toBe('NOT_RECORDED');
    },
  );

  it('renders unknown states as the text "Not recorded"', () => {
    render(
      <>
        <PhysicalStateChip state="AT_HOME" />
        <PhysicalStateChip state={undefined} />
      </>,
    );
    expect(screen.getAllByText('Not recorded')).toHaveLength(2);
    expect(screen.queryByText(/present|absent|at home/i)).not.toBeInTheDocument();
  });

  it('drops a location when the state is not recorded', () => {
    const row = toOccupancyRow({
      bed_allocation_id: 'b1',
      learner_id: LEARNER_A,
      physical_state: 'NOT_RECORDED',
      location: 'Home',
      observed_at: null,
      observed_by: null,
    });
    expect(row.location).toBeNull();
    expect(formatObservedAt(row.observed_at)).toBe('Not recorded');
  });

  it('never turns an unknown roll-call status into a mark', () => {
    expect(toRollCallStatus('ABSENT_WITHOUT_LEAVE')).toBe('UNMARKED');
    render(<RollCallStatusChip status="MISCONDUCT" />);
    expect(screen.getByText('Unmarked')).toBeInTheDocument();
  });

  it('shows only a support code from an error, never the server message or details', () => {
    const error = {
      response: {
        status: 409,
        data: {
          error: {
            code: 'BOARDING.OCCUPANCY.UNCERTAIN_STATE',
            message: 'Learner seen at clinic with guardian +254711111111',
            details: { welfare: 'counselling' },
          },
        },
      },
    };
    const { container } = render(<CustodyErrorRetry error={error} onRetry={() => undefined} />);
    const text = container.textContent ?? '';
    expect(text).toContain('BOARDING.OCCUPANCY.UNCERTAIN_STATE');
    expect(text).not.toMatch(/clinic|guardian|\+2547|counselling/i);
  });
});
