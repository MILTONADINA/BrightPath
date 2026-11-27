import {
  LMS_DISCUSSION_CAPABILITY as CAP,
  type LmsDiscussionCapabilityId,
} from '../common/capabilities/lms-discussion.capabilities';
import { LmsDiscussionAppealService } from './lms-discussion-appeal.service';
import { LmsDiscussionBlockService } from './lms-discussion-block.service';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import {
  MemoryDb,
  MemoryPort,
  SCHOOL,
  TENANT,
  actorOf,
  uuid,
} from './lms-discussion.spec-helper';

/** Grants exact capabilities per actor in SCHOOL only (test stand-in for OWNER-GRANT-001). */
class GrantedCapabilities extends LmsDiscussionCapabilityService {
  constructor(private readonly grants: Map<string, Set<string>>) {
    super();
  }

  has(
    _tenantId: string,
    organizationId: string,
    actorId: string,
    capability: LmsDiscussionCapabilityId,
  ): Promise<boolean> {
    return Promise.resolve(
      organizationId === SCHOOL &&
        (this.grants.get(actorId)?.has(capability) ?? false),
    );
  }
}

describe('BPB-LMS-DISCUSSION-UNLOCKING US-67.3 / US-67.4 thread view: capabilities, lock state, moderation summary, participant version (FR-002, FR-003, FR-004, FR-008)', () => {
  const author = uuid();
  const moderator = uuid();
  const reader = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let grants: Map<string, Set<string>>;
  let topic: string;
  let reply: string;

  const read = (actorId: string) =>
    new LmsDiscussionReadService(
      db.engine(),
      new GrantedCapabilities(grants),
      port,
    ).thread(actorOf(actorId), topic, {});

  const transition = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'abusive language',
    evidence_ref: 'case-note-7',
    ...over,
  });

  const quarantine = () =>
    new LmsDiscussionModerationService(db.engine(), port).quarantine(
      actorOf(moderator),
      reply,
      transition(),
    );

  const signPolicy = (appealWindowDays: number | null) =>
    db.tables.lms_discussion_policy_versions.push({
      id: uuid(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      appeal_window_days: appealWindowDays,
      quarantine_hides_descendants: true,
      signed_at: new Date(),
    });

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, moderator, reader]);
    grants = new Map();
    topic = port.seed(moderator);
    reply = port.seed(author, topic);
  });

  it('US-67.3 deny by default: an ungranted reader gets no capability and no moderation detail', async () => {
    await quarantine();
    const page = await read(reader);
    expect(page.viewer_capabilities).toEqual([]);
    expect(page.thread).toEqual({ locked: false, version: 1 });
    for (const item of page.items) {
      expect(item.moderation).toBeNull();
      expect(item.participant_version).toBeNull();
    }
  });

  it('US-67.3 viewer_capabilities lists exactly the thread capabilities held in this school', async () => {
    grants.set(
      moderator,
      new Set([
        CAP.QUARANTINE,
        CAP.LOCK,
        CAP.SAFEGUARDING_READ,
        CAP.RETENTION_EXECUTE,
      ]),
    );
    const page = await read(moderator);
    expect(page.viewer_capabilities).toEqual([CAP.QUARANTINE, CAP.LOCK]);
  });

  it('US-67.3 the author sees a safe summary of the quarantine; reasons and evidence never appear', async () => {
    const decision = await quarantine();
    const page = await read(author);
    const mine = page.items.find((i) => i.id === reply);
    expect(mine).toMatchObject({ state: 'quarantined', body: null });
    expect(mine?.moderation).toEqual({
      transition_id: decision.transition_id,
      operation: 'quarantine',
      state: 'in_effect',
      appealable: false,
      recorded_at: decision.recorded_at,
    });
    const wire = JSON.stringify(page);
    expect(wire).not.toContain('abusive language');
    expect(wire).not.toContain('case-note-7');
  });

  it('US-67.3 a moderation.read holder sees the summary; a quarantine holder without it does not', async () => {
    await quarantine();
    grants.set(moderator, new Set([CAP.MODERATION_READ]));
    grants.set(reader, new Set([CAP.QUARANTINE]));
    const asModerator = (await read(moderator)).items.find(
      (i) => i.id === reply,
    );
    expect(asModerator?.moderation?.operation).toBe('quarantine');
    expect(asModerator?.moderation?.appealable).toBe(false);
    const asReader = (await read(reader)).items.find((i) => i.id === reply);
    expect(asReader?.moderation).toBeNull();
  });

  it('FR-003 appealable needs the appeal capability AND the school’s signed window; an appeal marks it appealed', async () => {
    const decision = await quarantine();
    grants.set(author, new Set([CAP.APPEAL]));
    let mine = (await read(author)).items.find((i) => i.id === reply);
    expect(mine?.moderation?.appealable).toBe(false);
    // The in-memory clock stamps transitions near the epoch, so the signed
    // window is long enough to still be open today.
    signPolicy(40_000);
    mine = (await read(author)).items.find((i) => i.id === reply);
    expect(mine?.moderation?.appealable).toBe(true);
    await new LmsDiscussionAppealService(db.engine(), port).appeal(
      actorOf(author),
      decision.transition_id,
      transition({ base_version: mine?.version }),
    );
    mine = (await read(author)).items.find((i) => i.id === reply);
    expect(mine?.moderation?.state).toBe('appealed');
  });

  it('FR-003 an unsigned appeal window never reads as appealable', async () => {
    await quarantine();
    grants.set(author, new Set([CAP.APPEAL]));
    signPolicy(null);
    const mine = (await read(author)).items.find((i) => i.id === reply);
    expect(mine?.moderation?.appealable).toBe(false);
  });

  it('FR-004 participant_version is the block base: shown to a block holder, and to the author about themself only', async () => {
    grants.set(moderator, new Set([CAP.BLOCK]));
    let page = await read(moderator);
    const before = page.items.find((i) => i.id === reply);
    expect(before?.participant_version).toBe(1);
    const block = await new LmsDiscussionBlockService(db.engine(), port).block(
      actorOf(moderator),
      author,
      transition({
        topic_id: topic,
        base_version: before?.participant_version,
      }),
    );
    page = await read(moderator);
    expect(page.items.find((i) => i.id === reply)?.participant_version).toBe(2);
    const own = await read(author);
    const ownReply = own.items.find((i) => i.id === reply);
    expect(ownReply?.participant_version).toBe(2);
    expect(ownReply?.moderation).toMatchObject({
      transition_id: block.transition_id,
      operation: 'block',
    });
    expect(
      own.items.find((i) => i.id === topic)?.participant_version,
    ).toBeNull();
  });

  it('US-67.4 / FR-008 thread lock state and topic version come from the lock transitions', async () => {
    const locks = new LmsDiscussionLockService(db.engine(), port);
    await locks.lock(actorOf(moderator), topic, transition());
    expect((await read(reader)).thread).toEqual({ locked: true, version: 2 });
    await locks.reopen(
      actorOf(moderator),
      topic,
      transition({ base_version: 2 }),
    );
    expect((await read(reader)).thread).toEqual({ locked: false, version: 3 });
  });

  it('US-67.3 a capability held only in another school is not reported', async () => {
    const elsewhere = new LmsDiscussionReadService(
      db.engine(),
      {
        has: jest
          .fn()
          .mockImplementation((_t, org: string) =>
            Promise.resolve(org !== SCHOOL),
          ),
        organizationsWith: jest.fn(),
      } as unknown as LmsDiscussionCapabilityService,
      port,
    );
    const page = await elsewhere.thread(actorOf(reader), topic, {});
    expect(page.viewer_capabilities).toEqual([]);
  });
});
