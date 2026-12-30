import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsDiscussionCorrectService } from './lms-discussion-correct.service';
import { LmsDiscussionPublishService } from './lms-discussion-publish.service';
import { LmsDiscussionThreadController } from './lms-discussion-thread.controller';
import {
  FORUM,
  MemoryDb,
  MemoryPort,
  actorOf,
  uuid,
} from './lms-discussion.spec-helper';

/** INV-CONTRACT-023: topic publication and author correction publish what their services return. */
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(LmsDiscussionThreadController, handler, body).map(
    (problem) => `${handler}: ${problem}`,
  );

describe('INV-CONTRACT-023 discussion thread responses match their published DTOs', () => {
  const author = uuid();
  const publisher = uuid();
  let db: MemoryDb;
  let port: MemoryPort;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, publisher]);
  });

  it('publish: the publication transition of a draft and its replay', async () => {
    const topics = new LmsDiscussionPublishService(db.engine(), port);
    const draft = await topics.draftTopic(actorOf(author), FORUM, {
      intent_id: uuid(),
      body: 'Week 3 question',
    });
    const body = { intent_id: uuid(), base_version: 1 };
    const published = await topics.publish(
      actorOf(publisher),
      draft.object_id,
      body,
    );
    const replay = await topics.publish(
      actorOf(publisher),
      draft.object_id,
      body,
    );
    expect(replay).toEqual(published);
    expect(published).toMatchObject({ operation: 'publish' });
    expect([
      ...shape('publish', published),
      ...shape('publish', replay),
    ]).toEqual([]);
  });

  it('correct: a first and a second correction of the same contribution', async () => {
    const corrections = new LmsDiscussionCorrectService(db.engine(), port);
    const reply = port.seed(author, port.seed(publisher));
    const first = await corrections.correct(actorOf(author), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'typo',
      body: 'fixed text',
    });
    const second = await corrections.correct(actorOf(author), reply, {
      intent_id: uuid(),
      base_version: 2,
      reason: 'again',
      body: 'fixed again',
    });
    expect(second).toMatchObject({ base_version: 2, result_version: 3 });
    expect([...shape('correct', first), ...shape('correct', second)]).toEqual(
      [],
    );
  });
});
