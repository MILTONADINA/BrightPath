import { countOccupiedSeats } from './transport-assignment-decision.helper';

const scope = { tenant_id: 't', organization_id: 'o', trip_id: 'trip' };

describe('countOccupiedSeats paging', () => {
  it('reads every page of ended seats and custody events', async () => {
    const seats = Array.from({ length: 501 }, (_, i) => ({
      id: `s${i}`,
      student_id: `st${i}`,
    }));
    const events = Array.from({ length: 501 }, (_, i) => ({
      id: `e${i}`,
      student_id: `st${i}`,
      kind: 'boarded',
    }));
    const page = (rows: unknown[]) =>
      jest
        .fn()
        .mockResolvedValueOnce(rows.slice(0, 500))
        .mockResolvedValueOnce(rows.slice(500));
    const tx = {
      transport_trip_assignments: {
        count: jest.fn().mockResolvedValue(2),
        findMany: page(seats),
      },
      transport_custody_events: { findMany: page(events) },
    };
    const total = await countOccupiedSeats(tx as never, scope, 'me');
    expect(total).toBe(2 + 501);
    expect(tx.transport_trip_assignments.findMany).toHaveBeenCalledTimes(2);
    expect(tx.transport_custody_events.findMany).toHaveBeenCalledTimes(2);
    expect(tx.transport_custody_events.findMany.mock.calls[0][0].take).toBe(
      500,
    );
  });
});
