import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AlumniEventModelController } from './alumni-event-model.controller';
import {
  PUBLISH_INTENT,
  draftEvent,
  eventShapeWorld,
} from './alumni-event-shape.spec-helper';
import {
  createAlumniEvent,
  publishAlumniEventVersion,
} from './alumni-event-version.helper';

/** INV-CONTRACT-023: event creation and publication publish the event view their helpers return. */
describe('INV-CONTRACT-023 alumni event model responses match their published DTOs', () => {
  it('create and publish, first write and replay', async () => {
    const w = eventShapeWorld();
    const { body, created } = await draftEvent(w);
    const createdReplay = await createAlumniEvent(w.deps, w.ctx, body);
    // The in-memory rows are live objects: judge the draft before publishing it.
    expect(created.version?.state).toBe('DRAFT');
    for (const value of [created, createdReplay]) {
      expect(
        routeResponseMismatches(AlumniEventModelController, 'create', value),
      ).toEqual([]);
    }
    const publish = () =>
      publishAlumniEventVersion(
        w.deps,
        w.ctx,
        created.event_id,
        1,
        PUBLISH_INTENT,
      );
    const published = await publish();
    const publishedReplay = await publish();
    expect(published.version?.state).toBe('PUBLISHED');
    expect(published.version?.start_utc).toBeInstanceOf(Date);
    expect(publishedReplay).toEqual(published);
    for (const value of [published, publishedReplay]) {
      expect(
        routeResponseMismatches(AlumniEventModelController, 'publish', value),
      ).toEqual([]);
    }
  });
});
