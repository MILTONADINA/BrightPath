/** FR-013.a, FR-013.b (feature 67) and FR-002.a (feature 69). */
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { LmsGovernedRecordsReads } from './lms-governed-records-reads.service';
import { LmsGovernedRecordsService } from './lms-governed-records.service';
import {
  AUTHOR,
  DRAFTER,
  OTHER_SCHOOL,
  OTHER_TENANT,
  PLAN_KEY,
  PUBLISHER,
  SCHOOL,
  TENANT,
  governedWorld,
  holdDraft,
  planDraft,
  proofDraft,
} from './lms-governed-records.spec-helper';
import { quizProofKindsInForce } from './lms-governed-in-force.helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const refused = (code: string) => ({ response: { code } });
const drafter = { tenantId: TENANT, schoolId: SCHOOL, personId: DRAFTER };
const publisher = { tenantId: TENANT, schoolId: SCHOOL, personId: PUBLISHER };

function services() {
  const w = governedWorld();
  return {
    ...w,
    service: new LmsGovernedRecordsService(
      w.prisma,
      w.authority,
      w.contributions,
    ),
    reads: new LmsGovernedRecordsReads(w.prisma, w.authority),
  };
}

type Services = ReturnType<typeof services>;

async function publish(
  s: Services,
  family: 'discussion-holds' | 'discussion-retention' | 'offline-quiz-proofs',
  input: Parameters<LmsGovernedRecordsService['draft']>[2],
) {
  const draft = await s.service.draft(drafter, family, input);
  return s.service.publish(publisher, family, draft.id, {
    intentId: `publish-${input.intentId}`,
  });
}

beforeEach(() => jest.mocked(writeAuditWithFact).mockReset());

describe('governed discussion holds', () => {
  it('lifecycle sentinel hold: a draft holds nothing; publication places it and a release ends it', async () => {
    const s = services();
    const draft = await s.service.draft(
      drafter,
      'discussion-holds',
      holdDraft(),
    );
    expect(s.tables.lms_discussion_holds.rows).toHaveLength(0);
    await s.service.publish(publisher, 'discussion-holds', draft.id, {
      intentId: 'p1',
    });
    expect(s.tables.lms_discussion_holds.rows).toMatchObject([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        hold_ref: 'case-1',
        released_at: null,
        created_by: PUBLISHER,
      },
    ]);
    await publish(
      s,
      'discussion-holds',
      holdDraft({ intentId: 'd2', baseVersion: 1, action: 'release' }),
    );
    expect(s.tables.lms_discussion_holds.rows[0].released_at).toBeInstanceOf(
      Date,
    );
    expect(s.tables.lms_governed_records.rows).toHaveLength(4);
    expect(writeAuditWithFact).toHaveBeenCalledTimes(4);
  });

  it('refuses a second placement, a release of nothing, and a window on a hold', async () => {
    const s = services();
    await expect(
      s.service.draft(
        drafter,
        'discussion-holds',
        holdDraft({ action: 'release' }),
      ),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.NOTHING_IN_FORCE'));
    await publish(s, 'discussion-holds', holdDraft());
    await expect(
      s.service.draft(
        drafter,
        'discussion-holds',
        holdDraft({ intentId: 'again', baseVersion: 1 }),
      ),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.ALREADY_IN_FORCE'));
    const release = await s.service.draft(
      drafter,
      'discussion-holds',
      holdDraft({ intentId: 'r', baseVersion: 1, action: 'release' }),
    );
    await expect(
      s.service.publish(publisher, 'discussion-holds', release.id, {
        intentId: 'w',
        effectiveUntil: new Date('2999-01-01T00:00:00Z'),
      }),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.INVALID_WINDOW'));
  });
});

describe('who may draft and publish', () => {
  it('refuses the drafter as publisher and the author of the contribution', async () => {
    const s = services();
    const draft = await s.service.draft(
      drafter,
      'discussion-holds',
      holdDraft(),
    );
    s.named.add(DRAFTER).add(AUTHOR);
    await expect(
      s.service.publish(drafter, 'discussion-holds', draft.id, {
        intentId: 'p',
      }),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.SELF_APPROVAL_DENIED'));
    await expect(
      s.service.publish(
        { ...publisher, personId: AUTHOR },
        'discussion-holds',
        draft.id,
        { intentId: 'p' },
      ),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.SELF_APPROVAL_DENIED'));
    expect(s.tables.lms_discussion_holds.rows).toHaveLength(0);
  });

  it('refuses without a named approver, and a drafter without current staff authority', async () => {
    const s = services();
    const draft = await s.service.draft(
      drafter,
      'discussion-holds',
      holdDraft(),
    );
    s.named.delete(PUBLISHER);
    await expect(
      s.service.publish(publisher, 'discussion-holds', draft.id, {
        intentId: 'p',
      }),
    ).rejects.toMatchObject(refused('APPROVER_NOT_NAMED_YET'));
    s.named.add(PUBLISHER);
    s.staff.delete(DRAFTER);
    await expect(
      s.service.publish(publisher, 'discussion-holds', draft.id, {
        intentId: 'p',
      }),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.DRAFTER_NOT_AUTHORISED'));
    await expect(
      s.service.draft(
        drafter,
        'discussion-holds',
        holdDraft({ intentId: 'x' }),
      ),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.DRAFTER_NOT_AUTHORISED'));
    expect(s.tables.lms_discussion_holds.rows).toHaveLength(0);
  });

  it('lock sentinel: takes the school lock before any read of a draft or a publication', async () => {
    const s = services();
    const draft = await s.service.draft(
      drafter,
      'discussion-holds',
      holdDraft(),
    );
    expect(s.order[0]).toBe('lock');
    s.order.length = 0;
    await s.service.publish(publisher, 'discussion-holds', draft.id, {
      intentId: 'p',
    });
    expect(s.order[0]).toBe('lock');
  });

  it('replays an intent once, and refuses a changed or stale request', async () => {
    const s = services();
    const first = await s.service.draft(
      drafter,
      'discussion-holds',
      holdDraft(),
    );
    await expect(
      s.service.draft(drafter, 'discussion-holds', holdDraft()),
    ).resolves.toMatchObject({ id: first.id });
    await expect(
      s.service.draft(
        drafter,
        'discussion-holds',
        holdDraft({ reason: 'other' }),
      ),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.INTENT_CONFLICT'));
    const published = await s.service.publish(
      publisher,
      'discussion-holds',
      first.id,
      { intentId: 'p' },
    );
    await expect(
      s.service.publish(publisher, 'discussion-holds', first.id, {
        intentId: 'p',
      }),
    ).resolves.toMatchObject({ id: published.id });
    await expect(
      s.service.publish(publisher, 'discussion-holds', first.id, {
        intentId: 'p2',
      }),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.BASE_VERSION_STALE'));
    await expect(
      s.service.draft(
        drafter,
        'discussion-holds',
        holdDraft({ intentId: 'stale' }),
      ),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.BASE_VERSION_STALE'));
    await expect(
      s.service.publish(publisher, 'discussion-holds', published.id, {
        intentId: 'p3',
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('refusals before anything is written', () => {
  it('refuses an incomplete record, a foreign action and an unknown school', async () => {
    const s = services();
    const bad = [
      [
        'discussion-holds',
        {
          ...holdDraft(),
          payload: { contributionId: 'c', holdRef: ' ' },
        },
      ],
      [
        'offline-quiz-proofs',
        {
          ...proofDraft(),
          payload: {
            profileId: 'p',
            proofKind: 'trust_me',
            receiptRef: 'r',
          },
        },
      ],
      ['discussion-holds', { ...holdDraft(), action: 'approve' as const }],
    ] as const;
    for (const [family, input] of bad)
      await expect(
        s.service.draft(drafter, family, input),
      ).rejects.toMatchObject(refused('LMS.GOVERNED.INVALID_RECORD'));
    await expect(
      s.service.draft(
        { ...drafter, schoolId: 'unknown' },
        'discussion-holds',
        holdDraft(),
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(s.tables.lms_governed_records.rows).toHaveLength(0);
  });

  it('refuses a release when the placed hold no longer stands', async () => {
    const s = services();
    await publish(s, 'discussion-holds', holdDraft());
    s.tables.lms_discussion_holds.rows[0].released_at = new Date();
    await expect(
      publish(
        s,
        'discussion-holds',
        holdDraft({ intentId: 'r', baseVersion: 1, action: 'release' }),
      ),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.NOTHING_IN_FORCE'));
  });
});

describe('governed retention plans', () => {
  it('lifecycle sentinel retention: publication creates the approved plan and its items', async () => {
    const s = services();
    await publish(s, 'discussion-retention', planDraft());
    expect(s.tables.lms_discussion_retention_plans.rows).toMatchObject([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        purpose: 'discussion_content',
        status: 'approved',
        policy_ref: 'policy-v1',
        approved_by: PUBLISHER,
      },
    ]);
    expect(s.tables.lms_discussion_retention_plan_items.rows).toHaveLength(2);
    await publish(
      s,
      'discussion-retention',
      planDraft({ intentId: 'w', baseVersion: 1, action: 'withdraw' }),
    );
    expect(s.tables.lms_discussion_retention_plans.rows).toHaveLength(1);
  });

  it('refuses a plan without a policy reference, items, or with a foreign contribution', async () => {
    const s = services();
    const planKey = PLAN_KEY;
    for (const [payload, code] of [
      [
        { planKey, policyRef: ' ', items: planDraft().payload.items },
        'LMS.GOVERNED.INVALID_RECORD',
      ],
      [
        { planKey, policyRef: 'policy-v1', items: [] },
        'LMS.GOVERNED.INVALID_RECORD',
      ],
      [
        {
          planKey,
          policyRef: 'policy-v1',
          items: [{ kind: 'contribution', contributionId: 'foreign' }],
        },
        'LMS.GOVERNED.CONTRIBUTION_NOT_FOUND',
      ],
    ] as const)
      await expect(
        s.service.draft(
          drafter,
          'discussion-retention',
          planDraft({ payload: { ...payload, items: [...payload.items] } }),
        ),
      ).rejects.toMatchObject(refused(code));
    expect(s.tables.lms_governed_records.rows).toHaveLength(0);
  });

  it('refuses the publisher for a plan over their own contribution', async () => {
    const s = services();
    const draft = await s.service.draft(
      drafter,
      'discussion-retention',
      planDraft(),
    );
    s.named.add(AUTHOR);
    await expect(
      s.service.publish(
        { ...publisher, personId: AUTHOR },
        'discussion-retention',
        draft.id,
        { intentId: 'p' },
      ),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.SELF_APPROVAL_DENIED'));
    expect(s.tables.lms_discussion_retention_plans.rows).toHaveLength(0);
  });
});

describe('governed offline quiz proofs', () => {
  it('lifecycle sentinel proof: counts a kind only while the record in force says recorded', async () => {
    const s = services();
    const inForce = () =>
      quizProofKindsInForce(s.prisma, TENANT, SCHOOL, 'profile-1');
    await s.service.draft(drafter, 'offline-quiz-proofs', proofDraft());
    await expect(inForce()).resolves.toEqual([]);
    // Distinct instants for consecutive drafts even on a millisecond test clock.
    s.tables.lms_governed_records.rows[0].created_at = new Date(0);
    await publish(s, 'offline-quiz-proofs', proofDraft({ intentId: 'second' }));
    await expect(inForce()).resolves.toEqual(['anti_replay']);
    expect(s.tables.lms_offline_quiz_proofs.rows).toHaveLength(1);
    await publish(
      s,
      'offline-quiz-proofs',
      proofDraft({ intentId: 'w', baseVersion: 1, action: 'withdraw' }),
    );
    await expect(inForce()).resolves.toEqual([]);
    await publish(
      s,
      'offline-quiz-proofs',
      proofDraft({ intentId: 'again', baseVersion: 2 }),
    );
    await expect(inForce()).resolves.toEqual(['anti_replay']);
    expect(s.tables.lms_offline_quiz_proofs.rows).toHaveLength(1);
  });

  it('refuses a past window and ignores an expired record', async () => {
    const s = services();
    const draft = await s.service.draft(
      drafter,
      'offline-quiz-proofs',
      proofDraft(),
    );
    await expect(
      s.service.publish(publisher, 'offline-quiz-proofs', draft.id, {
        intentId: 'past',
        effectiveUntil: new Date('2000-01-01T00:00:00Z'),
      }),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.INVALID_WINDOW'));
    await s.service.publish(publisher, 'offline-quiz-proofs', draft.id, {
      intentId: 'p',
      effectiveUntil: new Date('2999-01-01T00:00:00Z'),
    });
    s.tables.lms_governed_records.rows[1].effective_until = new Date(
      '2000-01-01T00:00:00Z',
    );
    await expect(
      quizProofKindsInForce(s.prisma, TENANT, SCHOOL, 'profile-1'),
    ).resolves.toEqual([]);
  });
});

describe('isolation', () => {
  const others = [
    { tenantId: TENANT, schoolId: OTHER_SCHOOL },
    { tenantId: OTHER_TENANT, schoolId: SCHOOL },
  ];

  it.each(others)(
    'isolation sentinel: $tenantId $schoolId sees and changes nothing of another school',
    async (other) => {
      const s = services();
      const published = await publish(s, 'discussion-holds', holdDraft());
      const stranger = { ...other, personId: PUBLISHER };
      await expect(
        s.reads.current(stranger, 'discussion-holds', published.chainId),
      ).rejects.toBeDefined();
      await expect(
        s.reads.exact(stranger, 'discussion-holds', published.chainId, 1),
      ).rejects.toBeDefined();
      await expect(
        s.reads.history(stranger, 'discussion-holds', published.chainId, {}),
      ).resolves.toEqual({
        pagination: 'LIVE_KEYSET',
        items: [],
        nextAfter: null,
      });
      await expect(
        s.reads.draft(
          stranger,
          'discussion-holds',
          String(s.tables.lms_governed_records.rows[0].id),
        ),
      ).rejects.toBeDefined();
      await expect(
        s.service.publish(
          stranger,
          'discussion-holds',
          String(s.tables.lms_governed_records.rows[0].id),
          { intentId: 'x' },
        ),
      ).rejects.toBeDefined();
    },
  );

  it('predicate sentinel: every query of every lifecycle names the tenant and the school', async () => {
    const s = services();
    await publish(s, 'discussion-holds', holdDraft());
    await publish(
      s,
      'discussion-holds',
      holdDraft({ intentId: 'r', baseVersion: 1, action: 'release' }),
    );
    const plan = await publish(
      s,
      'discussion-retention',
      planDraft({ intentId: 'plan' }),
    );
    const proof = await publish(
      s,
      'offline-quiz-proofs',
      proofDraft({ intentId: 'proof' }),
    );
    await s.reads.current(publisher, 'discussion-retention', plan.chainId);
    await s.reads.exact(publisher, 'offline-quiz-proofs', proof.chainId, 1);
    await s.reads.history(publisher, 'offline-quiz-proofs', proof.chainId, {});
    await s.reads.draft(
      publisher,
      'discussion-holds',
      String(s.tables.lms_governed_records.rows[0].id),
    );
    await quizProofKindsInForce(s.prisma, TENANT, SCHOOL, 'profile-1');
    expect(s.wheres.length).toBeGreaterThan(20);
    for (const { table, where } of s.wheres)
      expect({ table, where }).toMatchObject({
        where: { tenant_id: TENANT, organization_id: SCHOOL },
      });
  });
});

describe('reads', () => {
  it('returns the version in force, the history and an exact version to the named approver only', async () => {
    const s = services();
    const first = await publish(s, 'discussion-retention', planDraft());
    await publish(
      s,
      'discussion-retention',
      planDraft({ intentId: 'w', baseVersion: 1, action: 'withdraw' }),
    );
    await expect(
      s.reads.current(publisher, 'discussion-retention', first.chainId),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.NOT_IN_FORCE'));
    await expect(
      s.reads.history(publisher, 'discussion-retention', first.chainId, {
        limit: 1,
      }),
    ).resolves.toMatchObject({
      pagination: 'LIVE_KEYSET',
      items: [{ version: 2, action: 'withdraw' }],
      nextAfter: 2,
    });
    await expect(
      s.reads.exact(publisher, 'discussion-retention', first.chainId, 1),
    ).resolves.toMatchObject({ version: 1, policyRef: 'policy-v1' });
    await expect(
      s.reads.exact(publisher, 'discussion-retention', first.chainId, 9),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      s.reads.current(drafter, 'discussion-retention', first.chainId),
    ).rejects.toMatchObject(refused('LMS.GOVERNED.NAMED_APPROVER_REQUIRED'));
  });
});
