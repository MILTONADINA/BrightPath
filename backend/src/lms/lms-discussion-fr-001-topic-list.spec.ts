import type { LmsTx } from './lms-discussion-contribution.port';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionPublishService } from './lms-discussion-publish.service';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionTopicsReadService } from './lms-discussion-topics-read.service';
import { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import {
  CLASS,
  FORUM,
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

const OTHER_CLASS = '00000000-0000-4000-8000-0000000000c2';

/** MemoryPort whose audience is per class, to prove server-side audience filtering. */
class ClassAudiencePort extends MemoryPort {
  memberOf = new Map<string, Set<string>>();
  audienceCalls = 0;

  async isCurrentAudience(
    _tx: LmsTx,
    _t: string,
    _o: string,
    classId: string,
    actor: string,
  ) {
    this.audienceCalls += 1;
    return this.memberOf.get(classId)?.has(actor) ?? false;
  }
}

type RawCall = { sql: string; values: unknown[] };

/**
 * Engine over the in-memory tables whose tx also answers the two raw list
 * statements: the forum rows supplied by the test, or the topic roots held
 * by the port (newest first).
 */
function listEngine(
  db: MemoryDb,
  port: MemoryPort,
  forumRows: Array<Record<string, unknown>>,
  calls: RawCall[],
): LmsDiscussionTransitionEngine {
  const queryRaw = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const sql = strings.join('?');
    calls.push({ sql, values });
    if (sql.includes('FROM forum_posts p')) {
      return Promise.resolve(
        [...port.posts.values()]
          .filter((p) => p.parentId === null)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((p) => ({
            id: p.id,
            forum_id: p.forumId,
            author_id: p.authorId,
            created_at: p.createdAt,
            excerpt: p.body,
          })),
      );
    }
    return Promise.resolve(forumRows);
  };
  const tx = new Proxy(
    {},
    {
      get: (_t, prop: string) =>
        prop === '$queryRaw' ? queryRaw : db.model(prop),
    },
  ) as unknown as LmsTx;
  return new LmsDiscussionTransitionEngine({
    $transaction: (fn: (t: LmsTx) => unknown) => fn(tx),
  } as never);
}

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-001 / US-67.1 forum and topic list reads (BP-BLUEPRINT-0660-AC-001)', () => {
  const author = uuid();
  const learner = uuid();
  const moderator = uuid();
  const outsider = uuid();
  let db: MemoryDb;
  let port: ClassAudiencePort;
  let calls: RawCall[];

  const forumRow = (id: string, classId: string, at: number) => ({
    id,
    title: `Forum ${id.slice(-2)}`,
    description: null,
    is_locked: false,
    created_at: new Date(at),
    class_id: classId,
    organization_id: SCHOOL,
  });

  const service = (forums: Array<Record<string, unknown>> = []) =>
    new LmsDiscussionTopicsReadService(
      listEngine(db, port, forums, calls),
      port,
    );

  beforeEach(() => {
    db = new MemoryDb();
    port = new ClassAudiencePort();
    port.audience = new Set([author, learner, moderator]);
    port.memberOf.set(CLASS, new Set([author, learner, moderator]));
    calls = [];
  });

  it('FR-001 the forum list carries tenant and school predicates and lists only forums in the caller’s current audience', async () => {
    const mine = uuid();
    const notMine = uuid();
    const page = await service([
      forumRow(mine, CLASS, 3000),
      forumRow(uuid(), CLASS, 2000),
      forumRow(notMine, OTHER_CLASS, 1000),
    ]).forums(actorOf(learner), {});
    expect(page.items.map((f) => f.id)).toContain(mine);
    expect(page.items.map((f) => f.id)).not.toContain(notMine);
    expect(page.items[0]).toEqual({
      id: mine,
      title: expect.any(String),
      description: null,
      class_id: CLASS,
      created_at: new Date(3000).toISOString(),
      forum_locked: false,
      course_id: null,
      course_title: null,
      viewer_capabilities: [],
    });
    expect(port.audienceCalls).toBe(2);
    const [call] = calls;
    expect(call.sql).toContain('f.tenant_id =');
    expect(call.sql).toContain('c.organization_id = ANY(');
    expect(call.values).toContain(TENANT);
    expect(call.values).toContainEqual([SCHOOL]);
  });

  it('FR-001 US-67.1 the forum item carries course_id, course_title and deny-by-default viewer_capabilities (OQ-67-P7, OQ-67-P8)', async () => {
    const course = uuid();
    const id = uuid();
    const granting = new LmsDiscussionCapabilityService();
    granting.has = () => Promise.resolve(true);
    const reads = new LmsDiscussionTopicsReadService(
      listEngine(
        db,
        port,
        [
          {
            ...forumRow(id, CLASS, 4000),
            course_id: course,
            course_title: 'Form 3 Chemistry',
          },
        ],
        calls,
      ),
      port,
      granting,
    );
    const page = await reads.forums(actorOf(learner), {});
    expect(page.items).toHaveLength(1);
    expect(page.items[0].course_id).toBe(course);
    expect(page.items[0].course_title).toBe('Form 3 Chemistry');
    expect(page.items[0].viewer_capabilities.length).toBeGreaterThan(0);
    expect(page.items[0].viewer_capabilities).not.toContain('teacher');
    const [call] = calls;
    expect(call.sql).toContain('f.course_id');
    expect(call.sql).toContain('co.tenant_id = f.tenant_id');
  });

  it('FR-001 a caller with no read-capable school gets an empty page without any query', async () => {
    const page = await service([forumRow(uuid(), CLASS, 1)]).forums(
      actorOf(learner, []),
      {},
    );
    expect(page).toEqual({ items: [], next_cursor: null });
    expect(calls).toHaveLength(0);
  });

  it('FR-001 the page is bounded at 100 and the cursor advances past every scanned row', async () => {
    await service([]).forums(actorOf(learner), { limit: 1000 });
    expect(calls[0].values).toContain(100);
    const last = uuid();
    const page = await service([
      forumRow(uuid(), CLASS, 2000),
      forumRow(last, OTHER_CLASS, 1000),
    ]).forums(actorOf(learner), { limit: 2 });
    expect(page.items).toHaveLength(1);
    expect(page.next_cursor).toEqual({
      after_created_at: new Date(1000).toISOString(),
      after_id: last,
    });
  });

  it('FR-001 a topic list of an unknown, other-school or out-of-audience forum is indistinguishable (404)', async () => {
    const reads = service();
    expect(await codeOf(reads.topics(actorOf(learner), uuid(), {}))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
    expect(
      await codeOf(reads.topics(actorOf(learner, [OTHER_SCHOOL]), FORUM, {})),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    expect(await codeOf(reads.topics(actorOf(outsider), FORUM, {}))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
  });

  it('US-67.1 an unpublished draft is listed only to its author; publication makes it visible to the audience', async () => {
    const topics = new LmsDiscussionPublishService(db.engine(), port);
    const draft = await topics.draftTopic(actorOf(author), FORUM, {
      intent_id: uuid(),
      body: 'Week 3 reading questions',
    });
    const asAuthor = await service().topics(actorOf(author), FORUM, {});
    expect(asAuthor.items).toEqual([
      expect.objectContaining({
        id: draft.object_id,
        published: false,
        version: 1,
        excerpt: 'Week 3 reading questions',
      }),
    ]);
    const asLearner = await service().topics(actorOf(learner), FORUM, {});
    expect(asLearner.items).toEqual([]);
    await topics.publish(actorOf(author), draft.object_id, {
      intent_id: uuid(),
      base_version: 1,
    });
    const published = await service().topics(actorOf(learner), FORUM, {});
    expect(published.items).toEqual([
      expect.objectContaining({
        id: draft.object_id,
        published: true,
        locked: false,
        version: 2,
      }),
    ]);
  });

  it('FR-001 a quarantined topic is withheld from the list; lock state and version come from the transitions', async () => {
    const hidden = port.seed(author);
    const open = port.seed(author);
    await new LmsDiscussionModerationService(db.engine(), port).quarantine(
      actorOf(moderator),
      hidden,
      { intent_id: uuid(), base_version: 1, reason: 'abuse' },
    );
    await new LmsDiscussionLockService(db.engine(), port).lock(
      actorOf(moderator),
      open,
      { intent_id: uuid(), base_version: 1, reason: 'exam period' },
    );
    for (const viewer of [author, learner, moderator]) {
      const page = await service().topics(actorOf(viewer), FORUM, {});
      expect(page.items.map((t) => t.id)).toEqual([open]);
      expect(page.items[0]).toMatchObject({ locked: true, version: 2 });
      expect(JSON.stringify(page)).not.toContain(hidden);
    }
  });

  it('FR-001 every topic-list statement is predicated on tenant, school and topic roots', async () => {
    port.seed(author);
    await service().topics(actorOf(learner), FORUM, { limit: 5 });
    const [call] = calls;
    expect(call.sql).toContain('p.tenant_id =');
    expect(call.sql).toContain('c.organization_id =');
    expect(call.sql).toContain('p.parent_post_id IS NULL');
    expect(call.values).toEqual(
      expect.arrayContaining([TENANT, SCHOOL, FORUM, 5]),
    );
  });
});
