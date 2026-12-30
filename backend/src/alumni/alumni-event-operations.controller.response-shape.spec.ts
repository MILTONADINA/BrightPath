import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { recordCheckIn } from './alumni-checkin.helper';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import { readAccommodationBasis } from './alumni-event-projection.helper';
import {
  ALUMNUS,
  SCHOOL,
  TENANT,
  eventShapeWorld,
  publishedEvent,
} from './alumni-event-shape.spec-helper';
import { requestReservation } from './alumni-reservation-transition.helper';

/** INV-CONTRACT-023: check-in and the protected basis read publish what their helpers return. */
describe('INV-CONTRACT-023 alumni event operations responses match their published DTOs', () => {
  it('checkIn (first write and replay) and basis (empty and with rows)', async () => {
    const w = eventShapeWorld();
    const { created } = await publishedEvent(w);
    const receipt = await requestReservation(w.deps, w.ctx, created.event_id, {
      intent_id: 'a6666666-6666-4666-8666-666666666666',
      alumni_id: ALUMNUS,
    });
    const body = {
      intent_id: 'a7777777-7777-4777-8777-777777777777',
      event_version: 1,
      reservation_id: receipt.reservation_id,
    };
    const checkedIn = await recordCheckIn(
      w.deps,
      w.ctx,
      created.event_id,
      body,
    );
    const replay = await recordCheckIn(w.deps, w.ctx, created.event_id, body);
    expect(replay).toEqual(checkedIn);
    for (const value of [checkedIn, replay]) {
      expect(
        routeResponseMismatches(
          AlumniEventOperationsController,
          'checkIn',
          value,
        ),
      ).toEqual([]);
    }
    const read = () =>
      readAccommodationBasis(w.deps, w.ctx, receipt.reservation_id);
    const empty = await read();
    w.db.seed('alumni_event_accommodation_bases', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      reservation_id: receipt.reservation_id,
      basis: 'Step-free access needed',
      recorded_by: null,
    });
    const withRows = await read();
    expect(empty.items).toHaveLength(0);
    expect(withRows.items).toHaveLength(1);
    for (const value of [empty, withRows]) {
      expect(
        routeResponseMismatches(
          AlumniEventOperationsController,
          'basis',
          value,
        ),
      ).toEqual([]);
    }
  });
});
