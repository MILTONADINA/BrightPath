import { isAwardPolicyBody } from './tertiary-policy-narrow.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryAwardClassificationService } from './tertiary-award-classification.service';
import { TertiaryAwardService } from './tertiary-award.service';
import { TertiaryClearanceService } from './tertiary-clearance.service';
import {
  classifyAward,
  clearanceMayRestrict,
  type AwardPolicyBody,
} from './tertiary-progression-rules.helper';
import {
  ACTOR,
  POLICY_BODIES,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');
const code = (c: ErrorCode) => ({ response: { code: c } });
const AWARD: AwardPolicyBody = (() => {
  const body = POLICY_BODIES.award;
  if (!isAwardPolicyBody(body))
    throw new Error('fixture award policy is invalid');
  return body;
})();

const result = (
  course_ref: string,
  attempt_no: number,
  score: string,
  over: Record<string, unknown> = {},
) => ({
  course_ref,
  attempt_no,
  score,
  weight: '1',
  scale_version: 'scale-v3',
  rounding_version: 'round-v2',
  ...over,
});

function awardSetup(awardBody: Record<string, unknown> = POLICY_BODIES.award) {
  const w = makeWorld();
  w.seedPolicy('grading');
  const policy = w.seedPolicy('award', awardBody);
  const args = [w.prisma, w.audit as never] as const;
  const classification = new TertiaryAwardClassificationService(...args);
  const awards = new TertiaryAwardService(...args);
  const classify = (results: unknown[], over: Record<string, unknown> = {}) =>
    classification.classify(w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      award_ref: 'BSC-1',
      policy_version_id: policy.id,
      results,
      intent_id: 'intent-classify-1',
      ...over,
    } as never);
  const record = (
    classificationId: string,
    over: Record<string, unknown> = {},
  ) =>
    awards.record(w.actor, {
      organization_id: SCHOOL,
      classification_id: classificationId,
      audience: 'class-2026',
      intent_id: 'intent-award-1',
      ...over,
    } as never);
  return { w, policy, classification, awards, classify, record };
}

describe('FR-011 / US-84.9 BP-BLUEPRINT-0554-001: award classification under the effective authority', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['below the boundary', '58.4', 'PASS'],
    ['exactly on the boundary', '58.5', 'MERIT'],
    ['above the boundary', '58.6', 'MERIT'],
    ['below the first boundary', '41.4', 'NOT_CLASSIFIED'],
    ['rounding first (58.45 -> 58.5 under half_up)', '58.45', 'MERIT'],
  ])(
    'FR-011: a score %s (%s) takes the policy class %s',
    (_label, score, expected) => {
      const verdict = classifyAward([result('C1', 1, score) as never], AWARD);
      expect(verdict).toMatchObject({ ok: true, class_code: expected });
    },
  );

  it('FR-011: rounding comes from the policy version, not a constant (floor policy keeps 58.45 below the boundary)', () => {
    const verdict = classifyAward([result('C1', 1, '58.45') as never], {
      ...AWARD,
      rounding_mode: 'floor',
    });
    expect(verdict).toMatchObject({
      ok: true,
      final_score: '58.4',
      class_code: 'PASS',
    });
  });

  it.each([
    ['latest', '60.0', 'MERIT'],
    ['best', '60.0', 'MERIT'],
    ['average', '50.0', 'PASS'],
  ] as const)(
    'FR-011: repeat treatment %s counts %s and keeps every attempt as provenance',
    (treatment, counted, klass) => {
      const verdict = classifyAward(
        [result('C1', 1, '40.0') as never, result('C1', 2, '60.0') as never],
        {
          ...AWARD,
          repeat_treatment: treatment,
          boundaries: [
            { class_code: 'PASS', min: '41.5' },
            { class_code: 'MERIT', min: '58.5' },
          ],
        },
      );
      expect(verdict).toMatchObject({ ok: true, class_code: klass });
      if (verdict.ok) {
        expect(verdict.provenance[0]).toMatchObject({
          treatment,
          counted: Number(counted).toString(),
        });
        expect(verdict.provenance[0].attempts).toHaveLength(2);
      }
    },
  );

  it('FR-011: results are weighted and mixed or example versions are rejected', async () => {
    const weighted = classifyAward(
      [
        result('C1', 1, '80', { weight: '3' }) as never,
        result('C2', 1, '40', { weight: '1' }) as never,
      ],
      AWARD,
    );
    expect(weighted).toMatchObject({
      ok: true,
      final_score: '70.0',
      class_code: 'MERIT',
    });
    expect(classifyAward([], AWARD)).toEqual({ ok: false, code: 'no_results' });
    const s = awardSetup();
    await expect(
      s.classify([result('C1', 1, '70', { scale_version: 'example-bands' })]),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_VERSION_MIXED));
    await expect(
      s.classify(
        [
          result('C1', 1, '70'),
          result('C2', 1, '70', { rounding_version: 'round-v1' }),
        ],
        { intent_id: 'intent-classify-2' },
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_VERSION_MIXED));
    expect(s.w.db.rows('tertiary_award_classifications')).toHaveLength(0);
  });

  it('US-84.9: classification is stored with the exact versions and provenance, replays by intent and refuses a changed replay', async () => {
    const s = awardSetup();
    const first = await s.classify([
      result('C1', 1, '40'),
      result('C1', 2, '60'),
      result('C2', 1, '70'),
    ]);
    expect(first).toMatchObject({
      scale_version: 'scale-v3',
      rounding_version: 'round-v2',
      repeat_treatment: 'latest',
      final_score: '65.0',
      class_code: 'MERIT',
      replayed: false,
    });
    expect(JSON.stringify(first.provenance)).toContain('"attempt_no":1');
    expect(
      (
        await s.classify([
          result('C1', 1, '40'),
          result('C1', 2, '60'),
          result('C2', 1, '70'),
        ])
      ).id,
    ).toBe(first.id);
    await expect(
      s.classify([result('C1', 1, '10')], { learner_ref: 'someone-else' }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
  });

  it('FR-011: a missing or stale award/grading policy refuses naming it', async () => {
    const s = awardSetup();
    await expect(
      s.classify([result('C1', 1, '50')], {
        policy_version_id: 'old-award-policy',
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_STALE,
        details: { policy: 'award' },
      },
    });
    s.w.db.rows('tertiary_policy_versions').splice(0);
    await expect(
      s.classify([result('C1', 1, '50')], { intent_id: 'intent-classify-3' }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'grading' },
      },
    });
  });
});

describe('FR-012 / US-84.10 BP-BLUEPRINT-0555-001: the award is an immutable transition that implies nothing else', () => {
  beforeEach(() =>
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-12-31T22:30:00Z')),
  );
  afterEach(() => jest.restoreAllMocks());

  const OTHER_TABLES = [
    'tertiary_ceremonies',
    'tertiary_ceremony_registrations',
    'tertiary_ceremony_registration_events',
    'tertiary_ceremony_attendance',
    'tertiary_certificates',
    'tertiary_certificate_events',
    'tertiary_alumni_invitations',
  ];

  it('US-84.10: recording graduation creates an award and no ceremony, attendance, certificate or invitation state', async () => {
    const s = awardSetup();
    const klass = await s.classify([result('C1', 1, '70')]);
    const award = await s.record(klass.id);
    expect(award).toMatchObject({
      version_no: 1,
      learner_ref: 'learner-1',
      award_ref: 'BSC-1',
      supersedes_id: null,
      replayed: false,
    });
    // 22:30Z on 31 Dec is already 1 Jan in a +03:00 school: authoritative school-local date.
    expect(award.awarded_on).toBe('2027-01-01');
    for (const table of OTHER_TABLES)
      expect(s.w.db.rows(table)).toHaveLength(0);
    expect(
      s.w.db.auditCalls.some(
        (c) =>
          c.params.resourceType === 'tertiary_award' &&
          c.opts?.tx !== undefined,
      ),
    ).toBe(true);
  });

  it('FR-012: a correction is a new version that supersedes by link; the original is retained; replays return the same award', async () => {
    const s = awardSetup();
    const klass = await s.classify([result('C1', 1, '70')]);
    const first = await s.record(klass.id);
    expect((await s.record(klass.id)).id).toBe(first.id);
    await expect(
      s.record(klass.id, { intent_id: 'intent-award-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    const second = await s.record(klass.id, {
      intent_id: 'intent-award-2',
      supersedes_id: first.id,
    });
    expect(second).toMatchObject({ version_no: 2, supersedes_id: first.id });
    expect(s.w.db.rows('tertiary_awards')).toHaveLength(2);
    await expect(
      s.record(klass.id, { audience: 'other' }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
  });

  it('FR-012: the award needs the award policy and a classification of this school', async () => {
    const s = awardSetup();
    const klass = await s.classify([result('C1', 1, '70')]);
    await expect(
      s.record('99999999-9999-4999-8999-999999999999', {
        intent_id: 'intent-award-x',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await expect(
      s.awards.record(actorFor([SIBLING_SCHOOL]), {
        organization_id: SIBLING_SCHOOL,
        classification_id: klass.id,
        audience: 'a',
        intent_id: 'intent-award-y',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_POLICY_MISSING));
    s.w.db.rows('tertiary_policy_versions').splice(0);
    await expect(
      s.record(klass.id, { intent_id: 'intent-award-z' }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'award' },
      },
    });
  });
});

describe('FR-010 / US-84.9 BP-BLUEPRINT-0553-001: clearance never rewrites academic truth', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  function clearanceSetup(withPolicy = true) {
    const w = makeWorld();
    if (withPolicy) w.seedPolicy('clearance');
    const policy = w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'clearance');
    const service = new TertiaryClearanceService(w.prisma, w.audit as never);
    const record = (over: Record<string, unknown> = {}) =>
      service.record(w.actor, {
        organization_id: SCHOOL,
        learner_ref: 'learner-1',
        kind: 'debt',
        status: 'OPEN',
        intent_id: 'intent-clear-1',
        ...over,
      } as never);
    const restrict = (over: Record<string, unknown> = {}) =>
      service.restrict(w.actor, {
        organization_id: SCHOOL,
        learner_ref: 'learner-1',
        kind: 'debt',
        policy_version_id: (policy?.id as string) ?? 'none',
        restriction_scope: 'ceremony-only',
        intent_id: 'intent-restrict-1',
        ...over,
      } as never);
    return { w, policy, service, record, restrict };
  }

  it('US-84.9: an earned award with unpaid obligations keeps its academic truth; the obligation is a separate record', async () => {
    const award = awardSetup();
    const klass = await award.classify([result('C1', 1, '70')]);
    const earned = await award.record(klass.id);
    const classificationRow = JSON.stringify(
      award.w.db.rows('tertiary_award_classifications'),
    );
    const awardRow = JSON.stringify(award.w.db.rows('tertiary_awards'));
    const service = new TertiaryClearanceService(
      award.w.prisma,
      award.w.audit as never,
    );
    const open = await service.record(award.w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      kind: 'debt',
      status: 'OPEN',
      intent_id: 'intent-clear-a',
    });
    expect(open).toMatchObject({ kind: 'debt', status: 'OPEN', version_no: 1 });
    expect(
      JSON.stringify(award.w.db.rows('tertiary_award_classifications')),
    ).toBe(classificationRow);
    expect(JSON.stringify(award.w.db.rows('tertiary_awards'))).toBe(awardRow);
    expect(earned.version_no).toBe(1);
    // Clearing it later is a new version, not an edit.
    const cleared = await service.record(award.w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      kind: 'debt',
      status: 'CLEARED',
      supersedes_id: open.id,
      intent_id: 'intent-clear-b',
    });
    expect(cleared).toMatchObject({
      status: 'CLEARED',
      version_no: 2,
      supersedes_id: open.id,
    });
    expect(award.w.db.rows('tertiary_clearances')).toHaveLength(2);
  });

  it('FR-010: the clearance service never touches award or classification tables (static guard)', () => {
    const { readFileSync } =
      jest.requireActual<typeof import('node:fs')>('node:fs');
    const source = readFileSync(
      `${__dirname}/tertiary-clearance.service.ts`,
      'utf8',
    );
    expect(source).not.toMatch(/tertiary_award/);
    expect(source).not.toMatch(/tertiary_certificates/);
  });

  it('FR-010: any restriction needs the exact independent policy, its minimum impact, a notice and an appeal window', async () => {
    const none = clearanceSetup(false);
    await expect(none.restrict()).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'clearance' },
      },
    });
    expect(none.w.db.rows('tertiary_clearances')).toHaveLength(0);

    const s = clearanceSetup();
    await expect(
      s.restrict({ restriction_scope: 'withhold-transcript' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_RESTRICTION_REFUSED));
    await expect(
      s.restrict({
        policy_version_id: 'old-policy',
        intent_id: 'intent-restrict-2',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_POLICY_STALE));
    expect(s.w.db.rows('tertiary_clearances')).toHaveLength(0);
    const ok = await s.restrict();
    expect(ok).toMatchObject({
      status: 'RESTRICTED',
      restriction_scope: 'ceremony-only',
      notice_ref: 'notice-intent-restrict-1',
    });
    expect(ok.appeal_until).toBe('2026-06-21T10:00:00.000Z'); // policy appeal_window_days = 6
    expect(clearanceMayRestrict(null, 'debt', 'x')).toBe(false);
    expect(
      clearanceMayRestrict(
        { kinds: ['library'], minimum_impact: 'x' },
        'debt',
        'x',
      ),
    ).toBe(false);
    expect((await s.restrict()).id).toBe(ok.id);
  });

  it('FR-010: changes must name the latest record, replay by intent and stay in their school', async () => {
    const s = clearanceSetup();
    const first = await s.record();
    await expect(
      s.record({ intent_id: 'intent-clear-2', status: 'CLEARED' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    expect((await s.record()).id).toBe(first.id);
    await expect(s.record({ status: 'CLEARED' })).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
    await expect(
      s.service.record(actorFor([SIBLING_SCHOOL]), {
        organization_id: SIBLING_SCHOOL,
        learner_ref: 'learner-1',
        kind: 'debt',
        status: 'OPEN',
        intent_id: 'intent-clear-s',
      }),
    ).resolves.toMatchObject({ version_no: 1 }); // a different school has its own independent record
    expect([TENANT, ACTOR]).toHaveLength(2);
  });
});
