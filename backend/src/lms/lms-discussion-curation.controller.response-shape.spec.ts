import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsDiscussionCurationController } from './lms-discussion-curation.controller';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import {
  MemoryDb,
  MemoryPort,
  SCHOOL,
  TENANT,
  actorOf,
  uuid,
} from './lms-discussion.spec-helper';

/** INV-CONTRACT-023: pin, lock, reopen, endorse and retention publish what their services return. */
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(LmsDiscussionCurationController, handler, body).map(
    (problem) => `${handler}: ${problem}`,
  );

describe('INV-CONTRACT-023 discussion curation responses match their published DTOs', () => {
  const author = uuid();
  const curator = uuid();
  let db: MemoryDb;
  let port: MemoryPort;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, curator]);
  });

  const dto = (base_version: number) => ({
    intent_id: uuid(),
    base_version,
    reason: 'curation',
  });

  it('pin and endorse: the recorded transition and its replay', async () => {
    const curation = new LmsDiscussionCurationService(db.engine(), port);
    const topic = port.seed(curator);
    const pinned = port.seed(author, topic);
    const answer = port.seed(author, topic);
    const pinBody = dto(1);
    const pin = await curation.pin(actorOf(curator), pinned, pinBody);
    const pinReplay = await curation.pin(actorOf(curator), pinned, pinBody);
    const endorse = await curation.endorse(actorOf(curator), answer, dto(1));
    expect(pinReplay).toEqual(pin);
    expect(endorse).toMatchObject({ operation: 'endorse', result_version: 2 });
    expect([
      ...shape('pin', pin),
      ...shape('pin', pinReplay),
      ...shape('endorse', endorse),
    ]).toEqual([]);
  });

  it('lock and reopen: both thread transitions', async () => {
    const locks = new LmsDiscussionLockService(db.engine(), port);
    const topic = port.seed(curator);
    const locked = await locks.lock(actorOf(curator), topic, dto(1));
    const reopened = await locks.reopen(actorOf(curator), topic, dto(2));
    expect(reopened).toMatchObject({ operation: 'unlock', result_version: 3 });
    expect([...shape('lock', locked), ...shape('reopen', reopened)]).toEqual(
      [],
    );
  });

  it('execute: a retention run with a completed and an excepted copy', async () => {
    const retention = new LmsDiscussionRetentionService(db.engine(), port);
    const topic = port.seed(author);
    const ordinary = port.seed(author, topic);
    const sealed = port.seed(author, topic);
    const planId = uuid();
    const scope = { tenant_id: TENANT, organization_id: SCHOOL };
    db.tables.lms_discussion_retention_plans.push({
      id: planId,
      ...scope,
      purpose: 'discussion_content',
      status: 'approved',
      approved_at: new Date(),
      approved_by: uuid(),
      policy_ref: 'LB-08 synthetic matrix v1',
    });
    db.tables.lms_discussion_retention_plan_items.push(
      {
        id: uuid(),
        ...scope,
        plan_id: planId,
        item_kind: 'contribution',
        contribution_id: ordinary,
      },
      {
        id: uuid(),
        ...scope,
        plan_id: planId,
        item_kind: 'safeguarding_evidence',
        contribution_id: sealed,
      },
    );
    const run = await retention.execute(actorOf(curator), planId, {
      intent_id: uuid(),
    });
    expect(run).toEqual({
      plan_id: planId,
      completed: 1,
      excepted: 1,
      remaining: 0,
    });
    expect(shape('execute', run)).toEqual([]);
  });
});
