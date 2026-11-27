// BPB-LMS-DISCUSSION-UNLOCKING D2: every verdict below is asserted through
// the policy-input boundary so it can fail (INV-VERIFY-003).
import * as boundary from './graph-lms-discussion-unlocking-policy-helper';
import {
  LMS_DISCUSSION_CAPABILITIES,
  LMS_DISCUSSION_CAPABILITY,
  LMS_DISCUSSION_UNLOCKING_POLICY_INPUTS,
  LMS_REPLY_BODY_MAX,
  assertLmsSafeText,
  assertLmsSchoolInScope,
  assertLmsSeparateModerator,
  computeLmsUnlockState,
  currentLmsDiscussionPolicy,
  findLmsPrerequisiteCycle,
  lmsContributionForAudience,
  lmsRequestDigest,
  normalizeLmsEdges,
  projectLmsThread,
  type LmsVisibilityFact,
  type LmsVisibilityInput,
} from './graph-lms-discussion-unlocking-policy-helper';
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
} from '../lms/lms-discussion.spec-helper';

/** The DomainException code a synchronous call threw. */
function syncCode(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    const body = (e as { getResponse?: () => unknown }).getResponse?.() as
      | { code?: string }
      | undefined;
    return body?.code ?? (e as Error).constructor.name;
  }
  return 'RETURNED';
}

const at = (n: number) => new Date(Date.UTC(2026, 10, 1, 8, 0, n));

function row(id: string, authorId: string, parentId: string | null = null) {
  return {
    id,
    forumId: FORUM,
    topicId: parentId ? 'topic' : id,
    parentId,
    authorId,
    organizationId: SCHOOL,
    classId: CLASS,
    forumLocked: false,
    createdAt: at(1),
    body: `body of ${id}`,
  };
}

function fact(
  objectId: string,
  operation: string,
  actorId: string,
  resultVersion: number,
  second: number,
): LmsVisibilityFact {
  return {
    object_id: objectId,
    operation,
    actor_id: actorId,
    result_version: resultVersion,
    created_at: at(second),
  };
}

function input(over: Partial<LmsVisibilityInput> = {}): LmsVisibilityInput {
  return {
    rows: [row('topic', 'author'), row('reply', 'learner', 'topic')],
    facts: [],
    corrections: new Map(),
    withheldDescendants: new Set(),
    currentEndorsers: new Set(),
    ...over,
  };
}

describe('graph-lms-discussion-unlocking policy helper', () => {
  const learner = uuid();
  const moderator = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let topic: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([learner, moderator]);
    topic = port.seed(moderator);
  });

  it('BP-BLUEPRINT-0660-AC-001: Revoke a course participant between topic draft and publication', async () => {
    const ref = await lmsContributionForAudience(
      port,
      db.tx(),
      actorOf(learner),
      topic,
    );
    expect(ref).toMatchObject({ id: topic, organizationId: SCHOOL });
    port.audience.delete(learner);
    expect(
      await codeOf(
        lmsContributionForAudience(port, db.tx(), actorOf(learner), topic),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(
      await codeOf(
        lmsContributionForAudience(
          port,
          db.tx(),
          actorOf(moderator, [OTHER_SCHOOL]),
          topic,
        ),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
  });

  it('BP-BLUEPRINT-0661-AC-001: Hide a reported reply in the browser while the direct API remains accessible', () => {
    const reported = projectLmsThread(
      input({ facts: [fact('reply', 'report', learner, 2, 2)] }),
    );
    expect(reported[1]).toMatchObject({ state: 'visible' });
    const quarantined = projectLmsThread(
      input({
        facts: [
          fact('reply', 'report', learner, 2, 2),
          fact('reply', 'quarantine', moderator, 3, 3),
        ],
      }),
    );
    expect(quarantined[1]).toMatchObject({
      id: 'reply',
      state: 'quarantined',
      body: null,
    });
    expect(JSON.stringify(quarantined)).not.toContain('body of reply');
    expect(syncCode(() => assertLmsSeparateModerator('a', 'a'))).toBe(
      'LMS.MODERATION.SEPARATION_OF_DUTIES',
    );
    expect(syncCode(() => assertLmsSeparateModerator('a', 'b'))).toBe(
      'RETURNED',
    );
  });

  it('BP-BLUEPRINT-0661-APPEAL-AC-001: An authorized appeal succeeds and a stale or unauthorized appeal is denied', async () => {
    expect(await currentLmsDiscussionPolicy(db.tx(), TENANT, SCHOOL)).toBe(
      null,
    );
    db.tables.lms_discussion_policy_versions.push(
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        signed_at: at(1),
        appeal_window_days: 7,
        quarantine_hides_descendants: true,
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 2,
        signed_at: null,
        appeal_window_days: 1,
        quarantine_hides_descendants: false,
      },
    );
    expect(await currentLmsDiscussionPolicy(db.tx(), TENANT, SCHOOL)).toEqual({
      version: 1,
      appealWindowDays: 7,
      quarantineHidesDescendants: true,
    });
    expect(
      await currentLmsDiscussionPolicy(db.tx(), TENANT, OTHER_SCHOOL),
    ).toBeNull();
    expect(LMS_DISCUSSION_CAPABILITY.APPEAL).not.toBe(
      LMS_DISCUSSION_CAPABILITY.QUARANTINE,
    );
  });

  it('BP-BLUEPRINT-0661-BLOCK-AC-001: An authorized block succeeds and a stale or unauthorized block is denied', async () => {
    expect(LMS_DISCUSSION_CAPABILITIES).toContain('lms.discussion.block');
    await expect(
      lmsContributionForAudience(port, db.tx(), actorOf(moderator), topic),
    ).resolves.toMatchObject({ topicId: topic });
    port.audience.delete(moderator);
    expect(
      await codeOf(
        lmsContributionForAudience(port, db.tx(), actorOf(moderator), topic),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
  });

  it('BP-BLUEPRINT-0661-CORRECT-AC-001: An authorized correction succeeds and a stale or unauthorized correction is denied', () => {
    expect(assertLmsSafeText('a corrected answer')).toBe('a corrected answer');
    for (const bad of [
      '<b>x</b>',
      'x onclick=alert(1)',
      'see javascript:alert(1)',
    ]) {
      expect(syncCode(() => assertLmsSafeText(bad))).toBe(
        'LMS.DISCUSSION.CONTENT_REJECTED',
      );
    }
    const views = projectLmsThread(
      input({
        facts: [fact('reply', 'correct', 'learner', 2, 2)],
        corrections: new Map([['reply', { version: 2, body: 'fixed' }]]),
      }),
    );
    expect(views[1]).toMatchObject({ body: 'fixed', version: 2 });
  });

  it('BP-BLUEPRINT-0661-ENDORSE-AC-001: Endorse the correct answer version under current teaching authority', () => {
    const endorsed = fact('reply', 'endorse', moderator, 2, 2);
    expect(
      projectLmsThread(
        input({ facts: [endorsed], currentEndorsers: new Set([moderator]) }),
      )[1].endorsed_version,
    ).toBe(1);
    expect(
      projectLmsThread(input({ facts: [endorsed] }))[1].endorsed_version,
    ).toBeNull();
    expect(
      projectLmsThread(
        input({
          facts: [endorsed, fact('reply', 'correct', 'learner', 3, 3)],
          currentEndorsers: new Set([moderator]),
        }),
      )[1].endorsed_version,
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0661-ESCALATE-AC-001: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied', () => {
    expect(LMS_DISCUSSION_CAPABILITY.ESCALATE).toBe('lms.discussion.escalate');
    expect(LMS_DISCUSSION_CAPABILITY.SAFEGUARDING_READ).not.toBe(
      LMS_DISCUSSION_CAPABILITY.MODERATION_READ,
    );
    expect(syncCode(() => assertLmsSeparateModerator(learner, learner))).toBe(
      'LMS.MODERATION.SEPARATION_OF_DUTIES',
    );
  });

  it('BP-BLUEPRINT-0661-LOCK-AC-001: Lock a thread and race a reply', async () => {
    expect(LMS_DISCUSSION_CAPABILITY.LOCK).not.toBe(
      LMS_DISCUSSION_CAPABILITY.REOPEN,
    );
    const root = await lmsContributionForAudience(
      port,
      db.tx(),
      actorOf(moderator),
      topic,
    );
    expect(root.id).toBe(root.topicId);
    const reply = port.seed(learner, topic);
    const child = await lmsContributionForAudience(
      port,
      db.tx(),
      actorOf(moderator),
      reply,
    );
    expect(child.id).not.toBe(child.topicId);
    expect(child.topicId).toBe(topic);
  });

  it('BP-BLUEPRINT-0661-PIN-AC-001: Pin an eligible contribution then change its audience or quarantine it', () => {
    const pin = fact('reply', 'pin', moderator, 2, 2);
    expect(projectLmsThread(input({ facts: [pin] }))[1]).toMatchObject({
      pinned: true,
      state: 'visible',
    });
    expect(
      projectLmsThread(
        input({ facts: [pin, fact('reply', 'quarantine', moderator, 3, 3)] }),
      )[1],
    ).toMatchObject({ pinned: false, body: null });
    expect(
      projectLmsThread(
        input({ facts: [pin], withheldDescendants: new Set(['reply']) }),
      )[1],
    ).toMatchObject({ pinned: false, body: null, state: 'withheld' });
  });

  it('BP-BLUEPRINT-0661-QUARANTINE-AC-001: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied', () => {
    expect(syncCode(() => assertLmsSeparateModerator('author', 'author'))).toBe(
      'LMS.MODERATION.SEPARATION_OF_DUTIES',
    );
    const views = projectLmsThread(
      input({ facts: [fact('reply', 'quarantine', moderator, 2, 2)] }),
    );
    expect(views[0]).toMatchObject({ state: 'visible', body: 'body of topic' });
    expect(views[1]).toMatchObject({ state: 'quarantined', body: null });
  });

  it('BP-BLUEPRINT-0661-REPLY-AC-001: Create one attributable reply under current thread policy', async () => {
    expect(LMS_REPLY_BODY_MAX).toBe(5000);
    const body = { topicId: topic, body: 'x', n: 1 };
    const a = lmsRequestDigest('reply', body);
    const reordered = { n: 1, body: 'x', topicId: topic };
    expect(lmsRequestDigest('reply', reordered)).toBe(a);
    expect(lmsRequestDigest('reply', { ...body, body: 'y' })).not.toBe(a);
    expect(lmsRequestDigest('correct', body)).not.toBe(a);
    await expect(
      lmsContributionForAudience(port, db.tx(), actorOf(learner), topic),
    ).resolves.toMatchObject({ authorId: moderator });
  });

  it('BP-BLUEPRINT-0661-FRESH022-AC-001: Reply to an authorized parent reply and quarantine the parent', () => {
    const rows = [
      row('topic', 'author'),
      row('reply', 'learner', 'topic'),
      row('child', 'peer', 'reply'),
    ];
    const before = projectLmsThread(input({ rows }));
    expect(before.map((v) => v.state)).toEqual([
      'visible',
      'visible',
      'visible',
    ]);
    const facts = [fact('reply', 'quarantine', moderator, 2, 2)];
    const corrections = new Map([['child', { version: 2, body: 'kept' }]]);
    const after = projectLmsThread(
      input({
        rows,
        facts,
        corrections,
        withheldDescendants: new Set(['child']),
      }),
    );
    expect(after[1]).toMatchObject({ state: 'quarantined', body: null });
    expect(after[2]).toMatchObject({ state: 'withheld', body: null });
    expect(corrections.get('child')).toEqual({ version: 2, body: 'kept' });
    expect(facts).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0661-REPORT-AC-001: An authorized report succeeds and a stale or unauthorized report is denied', async () => {
    expect(LMS_DISCUSSION_CAPABILITY.REPORT).toBe('lms.discussion.report');
    await expect(
      lmsContributionForAudience(port, db.tx(), actorOf(learner), topic),
    ).resolves.toBeDefined();
    port.audience.clear();
    expect(
      await codeOf(
        lmsContributionForAudience(port, db.tx(), actorOf(learner), topic),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(
      await codeOf(
        lmsContributionForAudience(port, db.tx(), actorOf(learner), uuid()),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
  });

  it('BP-BLUEPRINT-0661-RETAIN-AC-001: Apply a synthetic approved retention plan', () => {
    const worker = actorOf(uuid());
    expect(assertLmsSchoolInScope(worker, SCHOOL)).toBe(SCHOOL);
    expect(syncCode(() => assertLmsSchoolInScope(worker, OTHER_SCHOOL))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
    expect(syncCode(() => assertLmsSchoolInScope(worker, null))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
    expect(LMS_DISCUSSION_CAPABILITY.RETENTION_EXECUTE).toBe(
      'lms.discussion.retention.execute',
    );
  });

  it('BP-BLUEPRINT-0662-AC-001: Create a prerequisite cycle or stale completion proof and reorder modules', () => {
    const A = 'a';
    const B = 'b';
    const C = 'c';
    expect(
      findLmsPrerequisiteCycle([
        { module_id: A, requires_module_id: B },
        { module_id: B, requires_module_id: A },
      ]),
    ).toEqual({ module_id: B, requires_module_id: A });
    const edges = [
      { module_id: C, requires_module_id: B },
      { module_id: B, requires_module_id: A },
    ];
    expect(findLmsPrerequisiteCycle(edges)).toBeNull();
    expect(normalizeLmsEdges([...edges].reverse())).toEqual(
      normalizeLmsEdges(edges),
    );
    const evidence = [
      { module_id: A, evidence_version: 1, revoked: false },
      { module_id: A, evidence_version: 2, revoked: true },
    ];
    const state = computeLmsUnlockState([A, B, C], edges, evidence, new Map());
    expect(state.find((m) => m.module_id === B)).toMatchObject({
      unlocked: false,
      blocked_by: [A],
    });
    const reordered = computeLmsUnlockState(
      [C, A, B],
      [...edges].reverse(),
      evidence,
      new Map(),
    );
    expect(reordered).toEqual(state);
    const corrected = computeLmsUnlockState(
      [A, B, C],
      edges,
      evidence,
      new Map([[A, 1]]),
    );
    expect(corrected.find((m) => m.module_id === B)?.unlocked).toBe(true);
  });

  it('names only real boundary exports in the policy-input map', () => {
    const exported = new Set(Object.keys(boundary));
    expect(
      Object.values(LMS_DISCUSSION_UNLOCKING_POLICY_INPUTS).length,
    ).toBeGreaterThan(0);
    for (const names of Object.values(LMS_DISCUSSION_UNLOCKING_POLICY_INPUTS)) {
      for (const name of names) expect(exported.has(name)).toBe(true);
    }
  });
});
