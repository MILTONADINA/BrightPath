import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsDiscussionAppealService } from './lms-discussion-appeal.service';
import { LmsDiscussionBlockService } from './lms-discussion-block.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionSafeguardingService } from './lms-discussion-safeguarding.service';
import { LmsDiscussionUnlockingController } from './lms-discussion-unlocking.controller';
import {
  MemoryDb,
  MemoryPort,
  SCHOOL,
  TENANT,
  actorOf,
  uuid,
} from './lms-discussion.spec-helper';

/** INV-CONTRACT-023: moderation transitions publish what their services return. */
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(LmsDiscussionUnlockingController, handler, body).map(
    (problem) => `${handler}: ${problem}`,
  );

describe('INV-CONTRACT-023 discussion moderation responses match their published DTOs', () => {
  const author = uuid();
  const moderator = uuid();
  const reporter = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let topic: string;
  let reply: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, moderator, reporter]);
    topic = port.seed(moderator);
    reply = port.seed(author, topic);
  });

  const dto = (base_version: number) => ({
    intent_id: uuid(),
    base_version,
    reason: 'moderation',
  });

  it('report, quarantine and appeal: the recorded transitions and a repeated report', async () => {
    const moderation = new LmsDiscussionModerationService(db.engine(), port);
    const reportBody = dto(1);
    const report = await moderation.report(
      actorOf(reporter),
      reply,
      reportBody,
    );
    const reportAgain = await moderation.report(
      actorOf(reporter),
      reply,
      reportBody,
    );
    const quarantine = await moderation.quarantine(
      actorOf(moderator),
      reply,
      dto(1),
    );
    db.tables.lms_discussion_policy_versions.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      appeal_window_days: 14,
      quarantine_hides_descendants: null,
      signed_at: new Date(),
      signed_by: uuid(),
    });
    const appeals = new LmsDiscussionAppealService(db.engine(), port);
    const appeal = await appeals.appeal(
      actorOf(author),
      quarantine.transition_id,
      dto(2),
    );
    expect(reportAgain).toEqual(report);
    expect(appeal).toMatchObject({ operation: 'appeal', object_id: reply });
    expect([
      ...shape('report', report),
      ...shape('report', reportAgain),
      ...shape('quarantine', quarantine),
      ...shape('appeal', appeal),
    ]).toEqual([]);
  });

  it('block: the participant transition and its replay', async () => {
    const blocks = new LmsDiscussionBlockService(db.engine(), port);
    const body = { ...dto(1), topic_id: topic };
    const blocked = await blocks.block(actorOf(moderator), author, body);
    const replay = await blocks.block(actorOf(moderator), author, body);
    expect(replay).toEqual(blocked);
    expect([...shape('block', blocked), ...shape('block', replay)]).toEqual([]);
  });

  it('escalate: only the opaque case id and the transition, first and replay', async () => {
    const safeguarding = new LmsDiscussionSafeguardingService(
      db.engine(),
      port,
    );
    const body = { ...dto(1), safeguarding_note: 'learner disclosed harm' };
    const escalated = await safeguarding.escalate(
      actorOf(moderator),
      reply,
      body,
    );
    const replay = await safeguarding.escalate(actorOf(moderator), reply, body);
    expect(replay).toEqual(escalated);
    expect([
      ...shape('escalate', escalated),
      ...shape('escalate', replay),
    ]).toEqual([]);
  });
});
