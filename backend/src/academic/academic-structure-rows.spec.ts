import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  effectDigest,
  resolveEffectIntent,
} from './academic-effect-intent.helper';
import { runIntentOnce } from './academic-effect-intent-persistence.helper';
import {
  applyNamedRounding,
  checkBaseVersion,
  checkPolicyBinding,
  CORE_SCHOOL_OUTCOMES,
  computeContribution,
  evaluateCoreSchoolOutcome,
  evaluateScore,
  NAMED_ROUNDING_POLICIES,
  validateWeightSet,
} from '../common/graph-academic-structure-policy-helper';
import {
  defineAssessment,
  supersedeAssessment,
  type DefinitionDraft,
  type DefinitionVersion,
} from './assessment-definition-binding.helper';
import {
  publishOrSupersedePolicy,
  type PolicyVersion,
} from './assessment-policy-versions.helper';
import {
  ACADEMIC_DEFINE_ROLES,
  ACADEMIC_POLICY_ROLES,
  AcademicStructureRefusalException,
  academicNotFound,
  assertSchoolInScope,
  requireAcademicIdempotencyKey,
  toDefinitionVersionDto,
} from './academic-structure.helper';
import {
  DefineAssessmentDto,
  PublishAssessmentPolicyDto,
  ROUNDING_POLICY_NAMES,
} from './dto/academic-structure.dto';

/**
 * BPA-ACADEMIC-STRUCTURE (feature 02) behaviour specs. Each describe is named by the
 * spec row id it proves (features/feature-02-academic-structure.md, Functional Requirements
 * and User Stories). Pure logic and DTO contracts only: the persistence behaviour is proved
 * against a real PostgreSQL migration in supabase/migrations/tests/
 * assessment_policy_definition_versions.test.mjs.
 */

const ORG = '70000000-0000-4000-8000-000000000001';
const SIBLING_ORG = '70000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';
const TEACHER_ROLE = 'teacher';

const WEIGHTS_30_70 = [
  { component_key: 'test', weight: '30' },
  { component_key: 'exam', weight: '70' },
];

function policyV1(overrides: Partial<PolicyVersion> = {}): PolicyVersion {
  return {
    id: '50000000-0000-4000-8000-000000000001',
    version: 1,
    effective_from: '2026-01-01',
    effective_to: null,
    rounding_policy: 'HALF_UP_2DP',
    required_total: '100',
    weights: WEIGHTS_30_70,
    status_semantics: {},
    ...overrides,
  };
}

const baseDraft: DefinitionDraft = {
  period_id: '80000000-0000-4000-8000-000000000001',
  subject_id: '90000000-0000-4000-8000-000000000001',
  cohort_id: 'a0000000-0000-4000-8000-000000000001',
  component_key: 'test',
  policy_version_id: policyV1().id,
  max_score: '20',
  unit: 'marks',
  weight: '30',
  assessment_date: '2026-03-01',
};

const liveFacts = {
  has_live_assignment: true,
  existing: [] as DefinitionVersion[],
};

function validationMessages(instance: object): string[] {
  return validateSync(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).flatMap((error) => Object.values(error.constraints ?? {}));
}

describe('FR-001', () => {
  it('17 of 20 at weight 30 is exactly 25.5 before rounding, and 3 of 100 at weight 30 is exactly 0.9 (no binary float)', () => {
    const seventeen = computeContribution(
      new Prisma.Decimal('17'),
      new Prisma.Decimal('20'),
      new Prisma.Decimal('30'),
    );
    expect(seventeen.toFixed()).toBe('25.5');
    const three = computeContribution(
      new Prisma.Decimal('3'),
      new Prisma.Decimal('100'),
      new Prisma.Decimal('30'),
    );
    expect(three.toFixed()).toBe('0.9');
  });

  it('weights that overlap or leave a gap refuse calculation; nothing is normalised to 100', () => {
    expect(
      validateWeightSet(
        [
          { component_key: 'a', weight: '60' },
          { component_key: 'b', weight: '60' },
        ],
        '100',
      ),
    ).toEqual({ ok: false, refusal: 'WEIGHTS_OVERLAP' });
    expect(
      validateWeightSet([{ component_key: 'a', weight: '30' }], '100'),
    ).toEqual({
      ok: false,
      refusal: 'WEIGHTS_INCOMPLETE',
    });
  });

  it('publishing a valid version then superseding it keeps the prior version object unchanged (no republish)', () => {
    const first = policyV1();
    const before = JSON.stringify(first);
    const next = publishOrSupersedePolicy(
      [first],
      {
        effective_from: '2026-09-01',
        rounding_policy: 'HALF_UP_2DP',
        required_total: '100',
        weights: [
          { component_key: 'test', weight: '50' },
          { component_key: 'exam', weight: '50' },
        ],
        status_semantics: {},
      },
      '50000000-0000-4000-8000-000000000002',
      1,
    );
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    expect(next.value[0].effective_to).toBe('2026-09-01');
    expect(next.value[1].version).toBe(2);
    expect(JSON.stringify(first)).toBe(before);
  });

  it('a rounding policy outside the closed catalogue and a float-typed weight are refused', () => {
    const outside = publishOrSupersedePolicy(
      [],
      {
        effective_from: '2026-01-01',
        rounding_policy: 'ROUND_DOWN',
        required_total: '100',
        weights: WEIGHTS_30_70,
        status_semantics: {},
      },
      'id',
      null,
    );
    expect(outside).toEqual({ ok: false, refusal: 'ROUNDING_POLICY_UNKNOWN' });
    expect(
      validateWeightSet([{ component_key: 'a', weight: 0.3 }], '100'),
    ).toEqual({ ok: false, refusal: 'WEIGHT_INVALID' });
  });
});

describe('FR-002', () => {
  it('a zero or negative maximum, an out-of-range weight and an out-of-range date are refused with typed codes', () => {
    const policy = policyV1();
    expect(
      defineAssessment(
        { ...baseDraft, max_score: '0' },
        policy,
        liveFacts,
        'd1',
      ),
    ).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    expect(
      defineAssessment(
        { ...baseDraft, max_score: '-5' },
        policy,
        liveFacts,
        'd1',
      ),
    ).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    expect(
      defineAssessment(
        { ...baseDraft, weight: '150' },
        policy,
        liveFacts,
        'd1',
      ),
    ).toEqual({
      ok: false,
      refusal: 'WEIGHT_INVALID',
    });
    expect(
      defineAssessment(
        { ...baseDraft, assessment_date: '2026-02-30' },
        policy,
        liveFacts,
        'd1',
      ),
    ).toEqual({
      ok: false,
      refusal: 'DATE_INVALID',
    });
  });

  it('a second definition of the same subject, cohort, period and component collides; a stale policy is refused', () => {
    const policy = policyV1();
    const first = defineAssessment(baseDraft, policy, liveFacts, 'd1');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(
      defineAssessment(
        baseDraft,
        policy,
        { ...liveFacts, existing: [first.value] },
        'd2',
      ),
    ).toEqual({ ok: false, refusal: 'COLLISION' });
    expect(
      defineAssessment(
        { ...baseDraft, policy_version_id: 'old-policy' },
        policy,
        liveFacts,
        'd3',
      ),
    ).toEqual({ ok: false, refusal: 'POLICY_STALE' });
  });

  it('a change after grades exist writes version 2 and keeps version 1 readable and unchanged', () => {
    const policy = policyV1();
    const v1 = defineAssessment(baseDraft, policy, liveFacts, 'd1');
    expect(v1.ok).toBe(true);
    if (!v1.ok) return;
    const outcome = supersedeAssessment(
      v1.value,
      1,
      { ...baseDraft, max_score: '25' },
      policy,
      liveFacts,
      true,
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.in_use).toBe(true);
    expect(outcome.value.prior_version_retained).toBe(true);
    expect(outcome.value.next).toMatchObject({
      version: 2,
      supersedes_version: 1,
      max_score: '25',
    });
    expect(v1.value.max_score).toBe('20');
  });
});

describe('FR-003', () => {
  it('a core-school parent id cannot activate registration, GPA, rank, progression or competency, even if its id is in the enabled set', () => {
    const parentId = 'parent-family-contract';
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          {
            outcome,
            source_kind: 'CORE_SCHOOL_PARENT',
            atomic_contract_id: parentId,
          },
          new Set([parentId]),
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
    }
  });

  it('the policy request contract rejects any field that would switch an outcome on (whitelist, forbidNonWhitelisted)', () => {
    const body = plainToInstance(PublishAssessmentPolicyDto, {
      organization_id: ORG,
      effective_from: '2026-01-01',
      rounding_policy: 'HALF_UP_2DP',
      required_total: '100',
      weights: WEIGHTS_30_70,
      intent_id: '60000000-0000-4000-8000-000000000001',
      gpa_enabled: true,
    });
    expect(validationMessages(body).join(' ')).toMatch(/gpa_enabled/);
  });
});

describe('FR-004', () => {
  it('a school outside the actor scope answers the identical not-found body as an unknown school', () => {
    const scope = { tenantWide: false, organizationIds: [ORG] };
    expect(() => assertSchoolInScope(scope, SIBLING_ORG)).toThrow(
      NotFoundException,
    );
    let scopeBody: unknown;
    let unknownBody: unknown;
    try {
      assertSchoolInScope(scope, SIBLING_ORG);
    } catch (error) {
      scopeBody = (error as NotFoundException).getResponse();
    }
    try {
      throw academicNotFound();
    } catch (error) {
      unknownBody = (error as NotFoundException).getResponse();
    }
    expect(scopeBody).toEqual(unknownBody);
  });

  it('a definition is interpreted only under a policy version of its own school (the bound policy id must match)', () => {
    const otherSchoolPolicy = policyV1({
      id: '50000000-0000-4000-8000-0000000000ff',
    });
    const bound = defineAssessment(
      { ...baseDraft, policy_version_id: policyV1().id },
      otherSchoolPolicy,
      liveFacts,
      'd1',
    );
    expect(bound).toEqual({ ok: false, refusal: 'POLICY_STALE' });
  });
});

describe('FR-005', () => {
  it('a stale base version is refused and nothing is written: the supersession keeps the current version', () => {
    expect(checkBaseVersion(1, 2)).toEqual({
      ok: false,
      refusal: 'STALE_BASE_VERSION',
    });
    const policy = policyV1();
    const v1 = defineAssessment(baseDraft, policy, liveFacts, 'd1');
    if (!v1.ok) throw new Error('setup');
    expect(
      supersedeAssessment(v1.value, 0, baseDraft, policy, liveFacts, false),
    ).toEqual({
      ok: false,
      refusal: 'STALE_BASE_VERSION',
    });
  });

  it('a binding to a policy version that is no longer current fails before commit (POLICY_STALE)', () => {
    expect(checkPolicyBinding('old', 'current')).toEqual({
      ok: false,
      refusal: 'POLICY_STALE',
    });
  });

  it('effectful mutations require an Idempotency-Key header of a valid shape', () => {
    expect(() => requireAcademicIdempotencyKey(undefined)).toThrow(
      /Idempotency-Key/,
    );
    expect(() => requireAcademicIdempotencyKey('short')).toThrow(
      /Idempotency-Key/,
    );
    expect(requireAcademicIdempotencyKey('abcdef-123456')).toBe(
      'abcdef-123456',
    );
  });

  it('FR-005: the same Idempotency-Key with the identical body replays the stored response; a different body is refused', () => {
    const body = {
      organization_id: 'school-1',
      required_total: '100',
      weights: [{ component_key: 'test', weight: '30' }],
    };
    const digest = effectDigest('ASSESSMENT_POLICY_PUBLISH', null, body);
    // Field order does not change the effect, so it does not change the digest.
    expect(
      effectDigest('ASSESSMENT_POLICY_PUBLISH', null, {
        weights: [{ weight: '30', component_key: 'test' }],
        required_total: '100',
        organization_id: 'school-1',
      }),
    ).toBe(digest);
    // Any effect-defining field changes it, and so does the operation or target.
    expect(
      effectDigest('ASSESSMENT_POLICY_PUBLISH', null, {
        ...body,
        required_total: '90',
      }),
    ).not.toBe(digest);
    expect(effectDigest('ASSESSMENT_POLICY_SUPERSEDE', null, body)).not.toBe(
      digest,
    );
    expect(resolveEffectIntent(null, digest)).toEqual({
      ok: true,
      value: { kind: 'NEW' },
    });
    expect(
      resolveEffectIntent(
        { effect_digest: digest, response: { id: 'v1' } },
        digest,
      ),
    ).toEqual({
      ok: true,
      value: { kind: 'REPLAY', response: { id: 'v1' } },
    });
    expect(
      resolveEffectIntent(
        { effect_digest: digest, response: { id: 'v1' } },
        effectDigest('ASSESSMENT_POLICY_PUBLISH', null, {
          ...body,
          required_total: '90',
        }),
      ),
    ).toEqual({ ok: false, refusal: 'IDEMPOTENCY_KEY_REUSED' });
  });

  it('FR-005: a reused key with a different body runs no effect and records nothing; a new key runs once and records its response', async () => {
    const digest = effectDigest('ASSESSMENT_DEFINE', null, { period_id: 'p' });
    const effect = jest.fn(async () => ({ id: 'def-1', version: 1 }));
    const record = jest.fn(async (_response: object) => undefined);

    // Same key, stored under another digest: refused before the effect.
    await expect(
      runIntentOnce(
        {
          find: async () => ({
            effect_digest: 'f'.repeat(64),
            response: { id: 'old' },
          }),
          record,
        },
        digest,
        effect,
      ),
    ).rejects.toMatchObject({ refusal: 'IDEMPOTENCY_KEY_REUSED' });
    expect(effect).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();

    // No stored intent: the effect runs once and its response is recorded.
    const result = await runIntentOnce(
      { find: async () => null, record },
      digest,
      effect,
    );
    expect(result).toEqual({ id: 'def-1', version: 1 });
    expect(effect).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith({ id: 'def-1', version: 1 });

    // Same digest stored: the stored response replays and the effect does not run again.
    const replayed = await runIntentOnce(
      {
        find: async () => ({
          effect_digest: digest,
          response: { id: 'def-1' },
        }),
        record,
      },
      digest,
      effect,
    );
    expect(replayed).toEqual({ id: 'def-1' });
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it('FR-005: IDEMPOTENCY_KEY_REUSED is a 409 with a visible message and no protected identifiers', () => {
    const refusal = new AcademicStructureRefusalException(
      'IDEMPOTENCY_KEY_REUSED',
    );
    expect(refusal.getStatus()).toBe(409);
    expect(refusal.getResponse()).toEqual({
      code: 'IDEMPOTENCY_KEY_REUSED',
      message: expect.any(String),
    });
  });
});

describe('FR-006', () => {
  it('a JSON number for a weight, maximum, required total or score is rejected; only decimal strings are accepted', () => {
    const numericWeight = plainToInstance(DefineAssessmentDto, {
      organization_id: ORG,
      period_id: '80000000-0000-4000-8000-000000000001',
      subject_id: '90000000-0000-4000-8000-000000000001',
      cohort_id: 'a0000000-0000-4000-8000-000000000001',
      component_key: 'test',
      policy_version_id: '50000000-0000-4000-8000-000000000001',
      max_score: 20,
      unit: 'marks',
      weight: 30,
      assessment_date: '2026-03-01',
      intent_id: '60000000-0000-4000-8000-000000000001',
    });
    const messages = validationMessages(numericWeight).join(' ');
    expect(messages).toMatch(/max_score/);
    expect(messages).toMatch(/weight/);
    const numericTotal = plainToInstance(PublishAssessmentPolicyDto, {
      organization_id: ORG,
      effective_from: '2026-01-01',
      rounding_policy: 'HALF_UP_2DP',
      required_total: 100,
      weights: WEIGHTS_30_70,
      intent_id: '60000000-0000-4000-8000-000000000001',
    });
    expect(validationMessages(numericTotal).join(' ')).toMatch(
      /required_total/,
    );
  });

  it('a stored contribution and definition are returned as exact decimal strings', () => {
    const dto = toDefinitionVersionDto(
      {
        id: '50000000-0000-4000-8000-0000000000aa',
        organization_id: ORG,
        period_id: baseDraft.period_id,
        subject_id: baseDraft.subject_id,
        cohort_id: baseDraft.cohort_id,
        component_key: 'test',
      },
      {
        version: 1,
        supersedes_version: null,
        policy_version_id: policyV1().id,
        max_score: new Prisma.Decimal('20'),
        unit: 'marks',
        weight: new Prisma.Decimal('30'),
        assessment_date: new Date('2026-03-01T00:00:00.000Z'),
      },
    );
    expect(dto.max_score).toBe('20.0000');
    expect(dto.weight).toBe('30.0000');
    expect(typeof dto.max_score).toBe('string');
  });
});

describe('FR-007', () => {
  it('only the closed catalogue of named rounding policies is admitted, and the wire catalogue matches it', () => {
    expect(Object.keys(NAMED_ROUNDING_POLICIES)).toEqual(['HALF_UP_2DP']);
    expect([...ROUNDING_POLICY_NAMES]).toEqual(
      Object.keys(NAMED_ROUNDING_POLICIES),
    );
    expect(
      applyNamedRounding(new Prisma.Decimal('25.505'), 'HALF_UP_2DP'),
    ).toMatchObject({ ok: true });
    expect(
      applyNamedRounding(new Prisma.Decimal('25.505'), 'HALF_EVEN_2DP'),
    ).toEqual({
      ok: false,
      refusal: 'ROUNDING_POLICY_UNKNOWN',
    });
  });

  it('no status treatment is a default: an absent score with no school policy entry is refused, never zero or a pass', () => {
    expect(
      evaluateScore({ status: 'ABSENT' }, new Prisma.Decimal('20'), {}),
    ).toEqual({ ok: false, refusal: 'STATUS_UNDEFINED' });
    expect(
      evaluateScore({ status: 'ABSENT' }, new Prisma.Decimal('20'), {
        ABSENT: 'EXCLUDED',
      }),
    ).toEqual({ ok: true, value: { kind: 'NOT_COUNTED', status: 'ABSENT' } });
  });

  it('the policy request requires the school-supplied weights and rounding; no default is invented', () => {
    const missing = plainToInstance(PublishAssessmentPolicyDto, {
      organization_id: ORG,
      effective_from: '2026-01-01',
      intent_id: '60000000-0000-4000-8000-000000000001',
    });
    const messages = validationMessages(missing).join(' ');
    expect(messages).toMatch(/rounding_policy/);
    expect(messages).toMatch(/required_total|weights/);
  });
});

describe('US-02.1', () => {
  it('publish then supersede: the second version starts strictly after the first and only a current base may supersede', () => {
    const first = publishOrSupersedePolicy(
      [],
      {
        effective_from: '2026-01-01',
        rounding_policy: 'HALF_UP_2DP',
        required_total: '100',
        weights: WEIGHTS_30_70,
        status_semantics: {},
      },
      '50000000-0000-4000-8000-000000000001',
      null,
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(
      publishOrSupersedePolicy(
        first.value,
        {
          effective_from: '2026-09-01',
          rounding_policy: 'HALF_UP_2DP',
          required_total: '100',
          weights: WEIGHTS_30_70,
          status_semantics: {},
        },
        'x',
        7,
      ),
    ).toEqual({ ok: false, refusal: 'STALE_BASE_VERSION' });
    expect(
      publishOrSupersedePolicy(
        first.value,
        {
          effective_from: '2026-01-01',
          rounding_policy: 'HALF_UP_2DP',
          required_total: '100',
          weights: WEIGHTS_30_70,
          status_semantics: {},
        },
        'x',
        1,
      ),
    ).toEqual({ ok: false, refusal: 'DATE_INVALID' });
  });

  it('only the policy capability may publish: a teacher and a definer cannot publish, and a publisher does not define', () => {
    expect(ACADEMIC_POLICY_ROLES as readonly string[]).not.toContain(
      TEACHER_ROLE,
    );
    for (const role of ACADEMIC_POLICY_ROLES) {
      expect(ACADEMIC_DEFINE_ROLES as readonly string[]).not.toContain(role);
    }
  });
});

describe('US-02.2', () => {
  it('an in-use change keeps the historical interpretation: the new version carries the new maximum and the old one is untouched', () => {
    const policy = policyV1();
    const v1 = defineAssessment(baseDraft, policy, liveFacts, 'd1');
    if (!v1.ok) throw new Error('setup');
    const change = supersedeAssessment(
      v1.value,
      1,
      { ...baseDraft, max_score: '30' },
      policy,
      liveFacts,
      true,
    );
    expect(change.ok && change.value.next.version).toBe(2);
    expect(v1.value.version).toBe(1);
  });

  it('a definer with no live subject and cohort assignment is refused at commit (NO_ASSIGNMENT)', () => {
    const refused = defineAssessment(
      baseDraft,
      policyV1(),
      { ...liveFacts, has_live_assignment: false },
      'd1',
    );
    expect(refused).toEqual({ ok: false, refusal: 'NO_ASSIGNMENT' });
  });
});

describe('US-02.3', () => {
  it('with only core-school rows enabled, each outcome needs its own enabled contract; none is reachable from the core-school contracts', () => {
    const enabled = new Set([
      'core-school-assessment-policy',
      'core-school-assessment-definition',
    ]);
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          {
            outcome,
            source_kind: 'ATOMIC_CONTRACT',
            atomic_contract_id: `${outcome.toLowerCase()}-contract`,
          },
          enabled,
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
    }
  });
});
