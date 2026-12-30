import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AlumniEventReservationsController } from './alumni-event-reservations.controller';
import {
  ALUMNUS,
  eventShapeWorld,
  publishedEvent,
} from './alumni-event-shape.spec-helper';
import { requestReservation } from './alumni-reservation-transition.helper';

/** INV-CONTRACT-023: a reservation request publishes the receipt requestReservation returns. */
describe('INV-CONTRACT-023 alumni event reservation responses match their published DTOs', () => {
  it('request, first write and replay', async () => {
    const w = eventShapeWorld();
    const { created } = await publishedEvent(w);
    const body = {
      intent_id: 'a6666666-6666-4666-8666-666666666666',
      alumni_id: ALUMNUS,
    };
    const receipt = await requestReservation(
      w.deps,
      w.ctx,
      created.event_id,
      body,
    );
    const replay = await requestReservation(
      w.deps,
      w.ctx,
      created.event_id,
      body,
    );
    expect(receipt.state).toBe('registered');
    expect(replay).toEqual(receipt);
    for (const value of [receipt, replay]) {
      expect(
        routeResponseMismatches(
          AlumniEventReservationsController,
          'request',
          value,
        ),
      ).toEqual([]);
    }
  });
});
