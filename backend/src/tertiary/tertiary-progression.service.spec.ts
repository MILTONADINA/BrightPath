import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ROLES_KEY } from '../auth/roles.decorator';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryDeferralDecisionDto } from './dto/tertiary-progression.dto';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryDeferralController } from './tertiary-deferral.controller';
import { TertiaryDeferralReadService } from './tertiary-deferral-read.service';
import { TertiaryDeferralService } from './tertiary-deferral.service';
import { TertiaryProgressionController } from './tertiary-progression.controller';
import { TertiaryProgressionService } from './tertiary-progression.service';
import { TertiaryReinstatementService } from './tertiary-reinstatement.service';
import {
  deferralVisibility,
  reinstatementRefusals,
  standingDecisionAllowed,
} from './tertiary-progression-rules.helper';
import { seedLearner } from './programme-enrolment.spec-helper';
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
const STANDING = ['grading', 'examination', 'standing'] as const;

function progressionSetup(
  policies: readonly (typeof STANDING)[number][] = STANDING,
) {
  const w = makeWorld();
  w.seedPolicies(policies);
  const rule = w.db
    .rows('tertiary_policy_versions')
    .find((p) => p.policy_kind === 'standing');
  const learner = seedLearner(w, 1);
  w.db.rows('students')[0].profile_id = SIBLING_SCHOOL;
  const service = new TertiaryProgressionService(w.prisma, w.audit as never);
  const decide = (
    over: Record<string, unknown> = {},
    kinds: readonly string[] = ['STANDING', 'PROBATION'],
  ) =>
    service.decide(
      w.actor,
      {
        organization_id: SCHOOL,
        learner_ref: learner,
        kind: 'PROBATION',
        outcome_code: 'SUPPORT_INTERVAL',
        rule_version_id: (rule?.id as string) ?? 'no-rule',
        reason: 'Committee reviewed the calculated evidence',
        evidence: {
          calculation_version: 'calc-v7',
          calculated_value: '1.37',
          source_ref: 'calc-run-1',
        },
        intent_id: 'intent-progress-1',
        ...over,
      } as never,
      kinds,
    );
  return { w, rule, service, decide };
}

describe('FR-008 / US-84.7 BP-BLUEPRINT-0550-001: standing and probation are reasoned decisions', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('US-84.7: a GPA below a sample threshold with no approved rule creates nothing and names the missing policy', async () => {
    const s = progressionSetup(['grading', 'examination']);
    await expect(
      s.decide({
        evidence: {
          calculation_version: 'x',
          calculated_value: '0.5',
          source_ref: 'r',
        },
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'standing' },
      },
    });
    expect(s.w.db.rows('tertiary_progression_decisions')).toHaveLength(0);
    expect(JSON.stringify(s.w.db.auditCalls)).toContain('missing:standing');
  });

  it('US-84.7: with the approved rule and calculated evidence one reasoned decision is recorded with support interval, notice and appeal', async () => {
    const s = progressionSetup();
    const d = await s.decide();
    expect(d).toMatchObject({
      kind: 'PROBATION',
      version_no: 1,
      support_start: '2026-06-15',
      replayed: false,
    });
    expect(d.support_end).toBe('2026-07-02'); // rule support_interval_days = 17
    expect(d.appeal_until).toBe('2026-06-24T10:00:00.000Z'); // rule appeal_window_days = 9
    expect(d.notice_ref).toBe('notice-intent-progress-1');
    expect(s.w.db.rows('tertiary_progression_decisions')).toHaveLength(1);
    expect(
      s.w.db.auditCalls.some(
        (c) =>
          c.opts?.tx !== undefined &&
          c.params.resourceType === 'tertiary_progression_decision',
      ),
    ).toBe(true);
  });

  it('FR-008: the rule decides what counts - wrong calculation version, unknown outcome and missing evidence are refused', async () => {
    const s = progressionSetup();
    const reason = (r: string) => ({
      response: {
        code: ErrorCode.TERTIARY_RULE_REFUSED,
        details: { reason: r },
      },
    });
    await expect(
      s.decide({
        evidence: {
          calculation_version: 'old',
          calculated_value: '1',
          source_ref: 'r',
        },
      }),
    ).rejects.toMatchObject(reason('calculation_mismatch'));
    await expect(s.decide({ outcome_code: 'EXPELLED' })).rejects.toMatchObject(
      reason('outcome_not_in_rule'),
    );
    await expect(
      s.decide({ evidence: { calculation_version: 'calc-v7' } }),
    ).rejects.toMatchObject(reason('evidence_incomplete'));
    expect(s.w.db.rows('tertiary_progression_decisions')).toHaveLength(0);
    expect(
      standingDecisionAllowed(null, null, {
        kind: 'PROBATION',
        outcome_code: 'X',
      }),
    ).toEqual({ ok: false, code: 'policy_missing' });
  });

  it('FR-008: a stale rule version is refused naming the policy', async () => {
    const s = progressionSetup();
    await expect(
      s.decide({ rule_version_id: 'a-previous-rule' }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_STALE,
        details: { policy: 'standing' },
      },
    });
  });

  it('FR-008: a correction supersedes the version by link and must name the latest decision', async () => {
    const s = progressionSetup();
    const first = await s.decide();
    await expect(
      s.decide({ intent_id: 'intent-progress-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    const second = await s.decide({
      intent_id: 'intent-progress-2',
      supersedes_id: first.id,
      outcome_code: 'SUPPORT_INTERVAL',
    });
    expect(second).toMatchObject({ version_no: 2, supersedes_id: first.id });
    expect(s.w.db.rows('tertiary_progression_decisions')).toHaveLength(2);
  });

  it('J094-AC6 refuses stored self identity when the request omits the link', async () => {
    const s = progressionSetup();
    const learner = s.w.db.seed('students', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      profile_id: ACTOR,
      deleted_at: null,
    });
    await expect(s.decide({ learner_ref: learner.id })).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_CONFLICT_OF_INTEREST),
    );
    expect(s.w.db.rows('tertiary_progression_decisions')).toHaveLength(0);
  });

  it('FR-008: discontinuation needs its own route and authority and is never produced by the standing route', async () => {
    const s = progressionSetup();
    const discontinue = {
      kind: 'DISCONTINUATION',
      outcome_code: 'DISCONTINUED',
      intent_id: 'intent-discontinue-1',
    };
    await expect(s.decide(discontinue)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_NOT_AUTHORISED),
    );
    expect(s.w.db.rows('tertiary_progression_decisions')).toHaveLength(0);
    expect(await s.decide(discontinue, ['DISCONTINUATION'])).toMatchObject({
      kind: 'DISCONTINUATION',
      support_start: null,
    });
    // Two separate grants: nobody who may record standing may discontinue by the same grant.
    const decide = rolesForTertiaryCapability('tertiary.progression.decide');
    const discontinueRoles = rolesForTertiaryCapability(
      'tertiary.progression.discontinue',
    );
    expect(decide.filter((r) => discontinueRoles.includes(r))).toEqual([]);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        TertiaryProgressionController.prototype.discontinue,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(
        'storedSchoolCapability',
        TertiaryProgressionController.prototype.discontinue,
      ),
    ).toEqual(['tertiary.progression.discontinue']);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        TertiaryProgressionController.prototype.decide,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(
        'storedSchoolCapability',
        TertiaryProgressionController.prototype.decide,
      ),
    ).toEqual(['tertiary.progression.decide']);
  });

  it('FR-008: nothing but the explicit decision route can create a progression decision (no cache-derived side effect)', () => {
    const { readdirSync, readFileSync } =
      jest.requireActual<typeof import('node:fs')>('node:fs');
    const writers = readdirSync(__dirname)
      .filter(
        (f) =>
          f.endsWith('.ts') &&
          !f.endsWith('.spec.ts') &&
          !f.endsWith('.spec-helper.ts'),
      )
      .filter((f) =>
        readFileSync(`${__dirname}/${f}`, 'utf8').includes(
          'tertiary_progression_decisions.create',
        ),
      );
    expect(writers).toEqual(['tertiary-progression.service.ts']);
  });

  it('FR-008: a decision-maker cannot decide on themselves; replays are idempotent; another school is opaque', async () => {
    const s = progressionSetup();
    await expect(s.decide({ learner_user_id: ACTOR })).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_CONFLICT_OF_INTEREST),
    );
    const first = await s.decide();
    expect((await s.decide()).id).toBe(first.id);
    await expect(
      s.decide({ reason: 'Different reasoning' }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
    await expect(
      s.service.decide(
        actorFor([SIBLING_SCHOOL]),
        { organization_id: SIBLING_SCHOOL } as never,
        ['STANDING'],
      ),
    ).rejects.toBeDefined();
  });
});

// ---------------------------------------------------------------- deferral

function deferralSetup(
  policies: Parameters<ReturnType<typeof makeWorld>['seedPolicies']>[0] = [
    'deferral',
    'programme',
  ],
) {
  const w = makeWorld();
  w.seedPolicies(policies);
  const offering = w.seedOffering();
  const policy = w.db
    .rows('tertiary_policy_versions')
    .find((p) => p.policy_kind === 'deferral');
  const args = [w.prisma, w.audit as never] as const;
  const deferrals = new TertiaryDeferralService(...args);
  const reinstatements = new TertiaryReinstatementService(...args);
  const reads = new TertiaryDeferralReadService(...args);
  const defer = (over: Record<string, unknown> = {}) =>
    deferrals.decide(w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      offering_id: offering.id,
      policy_version_id: (policy?.id as string) ?? 'none',
      outcome: 'APPROVED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
      requested_at: new Date('2026-06-10T08:00:00Z'),
      reason_text: 'Serious family illness (protected)',
      intent_id: 'intent-defer-1',
      ...over,
    } as never);
  const reinstate = (id: string, over: Record<string, unknown> = {}) =>
    reinstatements.reinstate(w.actor, id, {
      organization_id: SCHOOL,
      effective_from: '2027-01-10',
      satisfied_prerequisites: ['PRE-ONE'],
      intent_id: 'intent-reinstate-1',
      ...over,
    });
  return {
    w,
    offering,
    policy,
    deferrals,
    reinstatements,
    reads,
    defer,
    reinstate,
  };
}

describe('FR-009 / US-84.8 BP-BLUEPRINT-0551-001: deferral is a versioned decision with a protected reason', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('US-84.8: ordinary status shows only the minimal deferral state; the protected reason is separate and its read is audited', async () => {
    const s = deferralSetup();
    const d = await s.defer();
    expect(d).toMatchObject({
      kind: 'DEFERRAL',
      outcome: 'APPROVED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
    });
    const status = await s.reads.status(s.w.actor, 'learner-1', {
      organization_id: SCHOOL,
    });
    expect(status).toEqual({
      state: 'DEFERRED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
    });
    expect(JSON.stringify(status)).not.toContain('illness');
    expect(
      JSON.stringify(s.w.db.rows('tertiary_deferral_decisions')),
    ).not.toContain('illness');
    expect(JSON.stringify(s.w.db.auditCalls)).not.toContain('illness');
    const before = s.w.db.auditCalls.length;
    const reason = await s.reads.reason(s.w.actor, d.id, {
      organization_id: SCHOOL,
    });
    expect(reason.reason_text).toContain('illness');
    expect(s.w.db.auditCalls.length).toBe(before + 1);
    expect(s.w.db.auditCalls[before].params).toMatchObject({
      action: 'READ',
      resourceType: 'tertiary_deferral_reason',
    });
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        TertiaryDeferralController.prototype.reason,
      ),
    ).toEqual([...rolesForTertiaryCapability('tertiary.deferral.reason.read')]);
    expect(
      await s.reads.status(s.w.actor, 'someone-else', {
        organization_id: SCHOOL,
      }),
    ).toEqual({ state: 'ACTIVE', effective_from: null, effective_to: null });
  });

  it('FR-009: deferralVisibility reveals reason and consequences only to the protected audience', () => {
    const facts = {
      state: 'DEFERRED' as const,
      effective_from: 'a',
      effective_to: 'b',
      reason: 'r',
      consequences: { x: 1 },
    };
    expect(deferralVisibility(facts, { canReadProtected: false })).toEqual({
      state: 'DEFERRED',
      effective_from: 'a',
      effective_to: 'b',
    });
    expect(deferralVisibility(facts, { canReadProtected: true })).toMatchObject(
      { reason: 'r', consequences: { x: 1 } },
    );
  });

  it('FR-009: no default duration - the interval is explicit, within the approved maximum, and consequences come from the policy', async () => {
    const s = deferralSetup();
    await expect(s.defer({ effective_to: '2028-12-01' })).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_INTERVAL_INVALID),
    );
    await expect(
      s.defer({
        effective_from: '2026-07-01',
        effective_to: '2026-07-01',
        intent_id: 'intent-defer-empty',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_INTERVAL_INVALID));
    const missing = plainToInstance(TertiaryDeferralDecisionDto, {
      organization_id: SCHOOL,
      learner_ref: 'l',
      offering_id: '99999999-9999-4999-8999-999999999999',
      policy_version_id: '99999999-9999-4999-8999-999999999999',
      outcome: 'APPROVED',
      effective_from: '2026-07-01',
      requested_at: '2026-06-10T08:00:00Z',
      reason_text: 'r',
      intent_id: 'i',
    });
    expect(
      (await validate(missing, { whitelist: true })).map((e) => e.property),
    ).toContain('effective_to');
    const d = await s.defer({ intent_id: 'intent-defer-ok' });
    expect(s.w.db.rows('tertiary_deferral_decisions')[0].consequences).toEqual(
      POLICY_BODIES.deferral.consequences,
    );
    expect(d.appeal_until).toBe('2026-06-23T10:00:00.000Z'); // policy appeal_window_days = 8
    // A caller cannot supply consequences: the contract has no such property.
    const forged = plainToInstance(TertiaryDeferralDecisionDto, {
      consequences: { access: 'all' },
    });
    expect(
      (
        await validate(forged, { whitelist: true, forbidNonWhitelisted: true })
      ).map((e) => e.property),
    ).toContain('consequences');
  });

  it('FR-009: a missing or stale deferral policy refuses naming it; history is immutable and idempotent', async () => {
    const none = deferralSetup(['programme']);
    await expect(none.defer()).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'deferral' },
      },
    });
    const s = deferralSetup();
    await expect(
      s.defer({ policy_version_id: 'an-old-policy' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_POLICY_STALE));
    const first = await s.defer();
    expect((await s.defer()).id).toBe(first.id);
    await expect(s.defer({ effective_to: '2026-11-01' })).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
    await expect(
      s.defer({ intent_id: 'intent-defer-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT)); // already deferred
    await expect(
      s.defer({
        intent_id: 'intent-defer-3',
        learner_ref: 'learner-9',
        learner_user_id: ACTOR,
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_CONFLICT_OF_INTEREST));
    expect(s.w.db.rows('tertiary_deferral_decisions')).toHaveLength(1);
  });

  it('FR-009: a refused deferral is recorded and the learner stays active; another school cannot see the offering', async () => {
    const s = deferralSetup();
    await s.defer({ outcome: 'REFUSED', effective_to: '2030-01-01' });
    expect(
      await s.reads.status(s.w.actor, 'learner-1', { organization_id: SCHOOL }),
    ).toMatchObject({ state: 'ACTIVE' });
    await expect(
      s.deferrals.decide(actorFor([SIBLING_SCHOOL]), {
        organization_id: SIBLING_SCHOOL,
        intent_id: 'intent-x',
      } as never),
    ).rejects.toBeDefined();
    expect(TENANT).toBeDefined();
  });
});

describe('FR-017 / US-84.8 BP-BLUEPRINT-0556-001: reinstatement revalidates instead of toggling', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('FR-017: a deferral decision needs a current capability - a title or any other role cannot issue it', () => {
    const grant = rolesForTertiaryCapability('tertiary.deferral.decide');
    expect(grant.length).toBeGreaterThan(0);
    expect(grant).not.toContain('teacher');
    expect(grant).not.toContain('student');
    expect(rolesForTertiaryCapability('tertiary.not.a.capability')).toEqual([]);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        TertiaryDeferralController.prototype.defer,
      ),
    ).toEqual([...grant]);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        TertiaryDeferralController.prototype.reinstate,
      ),
    ).toEqual([...grant]);
  });

  it('FR-017: reinstatement after the programme was withdrawn is refused with the exact reason and the deferral history stays', async () => {
    const s = deferralSetup();
    const d = await s.defer();
    s.w.db.rows('tertiary_programme_offerings')[0].status = 'withdrawn';
    await expect(s.reinstate(d.id)).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_REINSTATEMENT_REFUSED,
        details: { reasons: ['programme_withdrawn'] },
      },
    });
    expect(s.w.db.rows('tertiary_deferral_decisions')).toHaveLength(1);
    expect(
      await s.reads.status(s.w.actor, 'learner-1', { organization_id: SCHOOL }),
    ).toMatchObject({ state: 'DEFERRED' });
    expect(JSON.stringify(s.w.db.auditCalls)).toContain('programme_withdrawn');
  });

  it('FR-017: prerequisites are revalidated against the current programme policy and every unmet one blocks', async () => {
    const s = deferralSetup();
    const d = await s.defer();
    await expect(
      s.reinstate(d.id, { satisfied_prerequisites: [] }),
    ).rejects.toMatchObject({
      response: { details: { reasons: ['prerequisites_unmet'] } },
    });
    s.w.db.rows('tertiary_programme_offerings')[0].published_to = new Date(
      '2026-06-01T00:00:00Z',
    );
    await expect(
      s.reinstate(d.id, {
        satisfied_prerequisites: [],
        intent_id: 'intent-reinstate-2',
      }),
    ).rejects.toMatchObject({
      response: {
        details: { reasons: ['offering_not_open', 'prerequisites_unmet'] },
      },
    });
    expect(
      reinstatementRefusals(null, { required: [], satisfied: [] }, NOW),
    ).toEqual(['programme_withdrawn']);
  });

  it('US-84.8: reinstatement after a catalogue change revalidates, records the receipt, applies current consequences and supersedes by link', async () => {
    const s = deferralSetup();
    const d = await s.defer();
    // The deferral policy was re-published since the deferral: reinstatement uses the CURRENT one.
    s.w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'deferral')!.status = 'superseded';
    s.w.db.seed('tertiary_policy_versions', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      policy_kind: 'deferral',
      version_no: 2,
      status: 'published',
      body: {
        ...POLICY_BODIES.deferral,
        consequences: { academic: 'a2', fee: 'f2', access: 'x2', return: 'r2' },
      },
      published_by: ACTOR,
      intent_id: 'intent-deferral-v2',
    });
    const r = await s.reinstate(d.id);
    expect(r).toMatchObject({
      kind: 'REINSTATEMENT',
      outcome: 'APPROVED',
      version_no: 2,
      supersedes_id: d.id,
      effective_from: '2027-01-10',
    });
    const stored = s.w.db.rows('tertiary_deferral_decisions')[1];
    expect(stored.revalidation).toMatchObject({
      offering_status: 'published',
      policy_changed: true,
      prerequisites_required: ['PRE-ONE'],
    });
    expect(stored.consequences).toMatchObject({ return: 'r2' });
    expect(
      await s.reads.status(s.w.actor, 'learner-1', { organization_id: SCHOOL }),
    ).toMatchObject({ state: 'ACTIVE' });
    expect(s.w.db.rows('tertiary_deferral_decisions')[0].outcome).toBe(
      'APPROVED',
    ); // history immutable
    expect((await s.reinstate(d.id)).id).toBe(r.id); // replay
    await expect(
      s.reinstate(d.id, { intent_id: 'intent-reinstate-3' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
  });

  it('FR-017: only an approved deferral of this school can be reinstated', async () => {
    const s = deferralSetup();
    await expect(
      s.reinstate('99999999-9999-4999-8999-999999999999'),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
  });
});
