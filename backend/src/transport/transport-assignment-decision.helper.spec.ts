// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_custody_events @ 20261020000100_bpa_transport.sql
import { countOccupiedSeats } from './transport-assignment-decision.helper';

const scope = { tenant_id: 't', organization_id: 'o', trip_id: 'trip' };

describe('countOccupiedSeats paging [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] [PENDING MIGRATION — NOT DEPLOYED: transport_custody_events]', () => {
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
    const seatCalls = tx.transport_trip_assignments.findMany.mock.calls;
    expect(seatCalls[0][0]).not.toHaveProperty('cursor');
    expect(seatCalls[1][0]).toMatchObject({
      cursor: { id: 's499' },
      skip: 1,
      take: 500,
      orderBy: { id: 'asc' },
    });
    const eventCalls = tx.transport_custody_events.findMany.mock.calls;
    expect(eventCalls[0][0]).not.toHaveProperty('cursor');
    expect(eventCalls[1][0]).toMatchObject({
      cursor: { tenant_id_id: { tenant_id: 't', id: 'e499' } },
      skip: 1,
      take: 500,
      orderBy: { id: 'asc' },
    });
  });

  it('fetches one extra empty page when a page is exactly full', async () => {
    const seats = Array.from({ length: 500 }, (_, i) => ({
      id: `s${i}`,
      student_id: `st${i}`,
    }));
    const events = Array.from({ length: 500 }, (_, i) => ({
      id: `e${i}`,
      student_id: `st${i}`,
      kind: 'boarded',
    }));
    const tx = {
      transport_trip_assignments: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest
          .fn()
          .mockResolvedValueOnce(seats)
          .mockResolvedValueOnce([]),
      },
      transport_custody_events: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(events)
          .mockResolvedValueOnce([]),
      },
    };
    const total = await countOccupiedSeats(tx as never, scope, 'me');
    expect(total).toBe(500);
    expect(tx.transport_trip_assignments.findMany).toHaveBeenCalledTimes(2);
    expect(tx.transport_custody_events.findMany).toHaveBeenCalledTimes(2);
    expect(
      tx.transport_trip_assignments.findMany.mock.calls[1][0],
    ).toMatchObject({ cursor: { id: 's499' }, skip: 1 });
  });
});
