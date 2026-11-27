import { Prisma } from '@prisma/client';
import {
  CTX,
  EVENT,
  INTENT,
  ALUMNUS,
  ORG,
  fakeDeps,
  publishedEvent,
  rejection,
} from './alumni-event-model.spec-fixtures';
import { intentDigest } from './alumni-event-model.helper';
import {
  listEventReservations,
  requestReservation,
} from './alumni-reservation-transition.helper';

const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const row = (id: string) => ({
  id,
  receipt_id: `r-${id}`,
  state: 'registered',
  event_id: EVENT,
  event_version: 1,
  received_at_utc: new Date(0),
  received_local: 'x',
  timezone_calendar_version: 'v',
  source: 'self',
  intent_id: INTENT,
  alumni_id: ALUMNUS,
  alumni_event_guests: [
    { id: `g-${id}`, display_name: 'G', state: 'registered' },
  ],
});

describe('listEventReservations', () => {
  it('pages the scoped event reservations with guests and a next cursor', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    deps.db.alumni_event_reservations.findMany.mockResolvedValue([
      row('a'),
      row('b'),
    ]);
    const page = await listEventReservations(deps, CTX, EVENT, {
      limit: 1,
      cursor: 'c0',
    });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      reservation_id: 'a',
      alumni_id: ALUMNUS,
      guests: [{ id: 'g-a' }],
    });
    expect(page.next_cursor).toBe('a');
    const arg = deps.db.alumni_event_reservations.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      tenant_id: CTX.tenantId,
      organization_id: ORG,
      event_id: EVENT,
      id: { gt: 'c0' },
    });
    expect(arg.take).toBe(2);
  });

  it('defaults and caps the page and returns no cursor on the last page', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    deps.db.alumni_event_reservations.findMany.mockResolvedValue([row('a')]);
    expect(
      (await listEventReservations(deps, CTX, EVENT, {})).next_cursor,
    ).toBeNull();
    expect(
      deps.db.alumni_event_reservations.findMany.mock.calls[0][0].take,
    ).toBe(26);
    await listEventReservations(deps, CTX, EVENT, { limit: 900 });
    expect(
      deps.db.alumni_event_reservations.findMany.mock.calls[1][0].take,
    ).toBe(101);
  });

  it('404s an event outside the caller schools without reading reservations', async () => {
    const deps = fakeDeps();
    expect(
      (await rejection(listEventReservations(deps, CTX, EVENT, {}))).status,
    ).toBe(404);
    expect(deps.db.alumni_event_reservations.findMany).not.toHaveBeenCalled();
  });
});

describe('requestReservation race on the unique index', () => {
  it('refuses a second active place when the racing winner is not this intent', async () => {
    const deps = fakeDeps();
    deps.db.$transaction
      .mockRejectedValueOnce(p2002())
      .mockImplementation(async (w: (t: unknown) => unknown) => w(deps.db));
    const r = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
      }),
    );
    expect(r.code).toBe('ALUMNI.RESERVATION.DUPLICATE_ACTIVE');
  });

  it('replays the racing winner receipt when it carries this exact intent', async () => {
    const deps = fakeDeps();
    const body = { intent_id: INTENT, alumni_id: ALUMNUS };
    const digest = intentDigest('reservation.request', {
      eventId: EVENT,
      body,
    });
    deps.db.$transaction
      .mockRejectedValueOnce(p2002())
      .mockImplementation(async (w: (t: unknown) => unknown) => w(deps.db));
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      ...row('w'),
      request_digest: digest,
    });
    deps.db.alumni_event_guests.findMany.mockResolvedValue([{ id: 'g1' }]);
    const receipt = await requestReservation(deps, CTX, EVENT, body);
    expect(receipt).toMatchObject({ reservation_id: 'w' });
    expect(deps.db.alumni_event_guests.findMany.mock.calls[0][0].where).toEqual(
      { tenant_id: CTX.tenantId, reservation_id: 'w' },
    );
  });

  it('rethrows a non-unique failure unchanged', async () => {
    const deps = fakeDeps();
    const boom = new Error('db down');
    deps.db.$transaction.mockRejectedValueOnce(boom);
    await expect(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
      }),
    ).rejects.toBe(boom);
  });
});
