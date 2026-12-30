import { AlumniEventModelController } from './alumni-event-model.controller';
import { publishAlumniEventVersion } from './alumni-event-version.helper';
import { routeOf } from './alumni-event-model.us-routes.spec-fixtures';
import {
  CTX,
  EVENT,
  INTENT,
  LOCATION,
  fakeDeps,
  publishedEvent,
  publishedVersion,
  rejection,
} from './alumni-event-model.spec-fixtures';

describe('US-46.1 create an event with an unambiguous local interval and validated location', () => {
  function draft(overrides: Record<string, unknown>) {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(
      publishedEvent({ model_state: 'DRAFT', published_version: null }),
    );
    deps.db.alumni_event_versions.findFirst.mockResolvedValue(
      publishedVersion({
        state: 'DRAFT',
        publish_intent_id: null,
        ...overrides,
      }),
    );
    return deps;
  }

  it('publish is a separate capability on the exact version route', () => {
    expect(routeOf(AlumniEventModelController, 'publish')).toMatchObject({
      path: 'events/:id/versions/:version/publish',
      capabilities: ['alumni.event.publish'],
    });
    expect(routeOf(AlumniEventModelController, 'create').capabilities).toEqual([
      'alumni.event.create',
    ]);
  });

  it('a date-only interval and an unvalidated location are both named', async () => {
    const deps = draft({ local_start: '2026-12-12', location_ref_id: null });
    const refused = await rejection(
      publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT),
    );
    expect(refused.body.details).toMatchObject({
      missing: ['interval_contract', 'location_contract'],
    });
  });

  it('with a full interval, zone, rule version and validated venue the exact version publishes with derived UTC', async () => {
    const deps = draft({ location_ref_id: LOCATION });
    deps.db.alumni_event_locations.findFirst.mockResolvedValue({
      validated_at: new Date(),
    });
    const view = await publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT);
    expect(view.state).toBe('PUBLISHED');
    const update = deps.db.alumni_event_versions.update.mock.calls[0][0].data;
    expect(update.start_utc.toISOString()).toBe('2026-12-12T15:00:00.000Z');
    expect(update.timezone_calendar_version).toMatch(
      /^gregory@iana-tzdata-\d{4}[a-z]\/Africa\/Nairobi$/,
    );
  });

  it('only the current version can be published', async () => {
    const deps = draft({});
    deps.db.alumni_events.findFirst.mockResolvedValue(
      publishedEvent({ current_version: 2, published_version: null }),
    );
    expect(
      (await rejection(publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT)))
        .code,
    ).toBe('ALUMNI.EVENT.VERSION_STALE');
  });
});
