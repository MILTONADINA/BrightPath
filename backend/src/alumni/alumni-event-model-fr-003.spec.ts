import { requestReservation } from './alumni-reservation-transition.helper';
import { createAlumniEvent } from './alumni-event-version.helper';
import {
  ALUMNUS,
  CTX,
  EVENT,
  INTENT,
  ORG,
  arrangeReservable,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';
import type { AlumniEventCreateDto } from './dto/alumni-event-model.dto';

describe('FR-003 audience derived on the server from graduation facts and consent', () => {
  it('a client-supplied audience is refused before any write', async () => {
    const deps = fakeDeps();
    const body = {
      intent_id: INTENT,
      organization_id: ORG,
      title: 'T',
      event_type: 'reunion',
      audience: 'all-alumni',
    };
    const refused = await rejection(
      createAlumniEvent(deps, CTX, body as unknown as AlumniEventCreateDto),
    );
    expect(refused.status).toBe(400);
    expect(deps.db.alumni_events.create).not.toHaveBeenCalled();
  });

  it('without a consent authority answer no alumnus is in the audience', async () => {
    const deps = fakeDeps();
    arrangeReservable(deps);
    const refused = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
      }),
    );
    expect(refused.code).toBe('ALUMNI.AUDIENCE.NOT_ELIGIBLE');
    expect(deps.db.alumni_event_reservations.create).not.toHaveBeenCalled();
  });

  it('an alumnus of the event school with recorded event consent is eligible', async () => {
    const deps = fakeDeps(undefined, { eventConsent: async () => true });
    arrangeReservable(deps);
    const receipt = await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
    });
    expect(receipt.state).toBe('registered');
    // The alumnus lookup is predicated on tenant and the event's leaf school.
    expect(deps.db.alumni.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: CTX.tenantId,
      students: { is: { organization_id: ORG } },
    });
  });
});
