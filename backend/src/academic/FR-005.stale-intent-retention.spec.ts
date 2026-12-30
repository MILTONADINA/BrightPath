// FR-005 (INV-CONC-019, INV-CONC-008) and FR-002: a change to roster, assignment, assessment or
// policy between draft and commit is rejected by compare-and-set, RETAINING both the authored
// intent (semantic fields + effect digest, echoed, nothing persisted) and the current authorized
// version (read inside the same scoped transaction). Idempotency-Key and intent_id bind the
// effect-defining digest. Foreign/unknown ids keep the identical not-found body.
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { effectDigest, semanticDigest } from './academic-effect-intent.helper';
import {
  AcademicStaleRefusalException,
  authoredIntentOf,
  throwIfStaleOrRefused,
} from './academic-stale-refusal.helper';
import { AcademicStructureRefusalException } from './academic-structure.helper';
import { assertGradeCommitPreconditions } from './assessment-grade-commit-precondition.helper';
import type { AssessmentDefinitionVersionDto } from './dto/academic-structure.dto';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const DEF = '33333333-3333-4333-8333-333333333333';
const POLICY_V1 = '44444444-4444-4444-8444-444444444444';
const POLICY_V2 = '55555555-5555-4555-8555-555555555555';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const INTENT = '77777777-7777-4777-8777-777777777777';

const body = { intent_id: INTENT, base_version: 1, max_score: '20' };
const authored = authoredIntentOf('ASSESSMENT_CHANGE', DEF, body);

const currentDefinition = {
  definition_id: DEF,
  version: 2,
} as unknown as AssessmentDefinitionVersionDto;

function policyRow(id: string) {
  return {
    id,
    organization_id: SCHOOL,
    version: 1,
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
    rounding_policy: 'HALF_UP_2DP',
    required_total: new Prisma.Decimal('100'),
    weights: [{ component_key: 'test', weight: '100' }],
    status_semantics: {},
    descriptor_profile_key: null,
  };
}

function gradeTx(opts: {
  locked?: boolean;
  identity?: boolean;
  live?: boolean;
  version?: number;
  boundPolicy?: string;
}) {
  return staffedAt(
    {
      $queryRaw: jest
        .fn()
        .mockResolvedValue(opts.locked === false ? [] : [{ id: SCHOOL }]),
      assessment_definitions: {
        findFirst: jest.fn().mockResolvedValue(
          opts.identity === false
            ? null
            : {
                id: DEF,
                organization_id: SCHOOL,
                period_id: 'p',
                subject_id: 's',
                cohort_id: 'c',
                component_key: 'test',
              },
        ),
      },
      terms: {
        findFirst: jest.fn().mockResolvedValue({ academic_year_id: 'y' }),
      },
      class_subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue(opts.live === false ? null : { id: 'cs' }),
      },
      assessment_definition_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'ver',
          version: opts.version ?? 1,
          supersedes_version: null,
          policy_version_id: opts.boundPolicy ?? POLICY_V1,
          max_score: new Prisma.Decimal('20'),
          unit: 'marks',
          weight: new Prisma.Decimal('30'),
          assessment_date: new Date('2026-03-01T00:00:00Z'),
        }),
      },
      assessment_definition_version_actors: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      assessment_policy_versions: {
        findFirst: jest
          .fn()
          .mockImplementation(({ where }: { where: { id?: string } }) =>
            Promise.resolve(policyRow(where.id ?? POLICY_V1)),
          ),
      },
    },
    SCHOOL,
  );
}

const input = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  definitionId: DEF,
  baseDefinitionVersion: 1,
  basePolicyVersionId: POLICY_V1,
  committingActorId: ACTOR,
  authored,
};

describe('FR-005: stale inputs retain authored intent and the current version', () => {
  it('FR-005: the authored intent echoes the semantic fields and digest, including intent_id', () => {
    expect(authored).toMatchObject({
      operation: 'ASSESSMENT_CHANGE',
      target_id: DEF,
      intent_id: INTENT,
      fields: body,
    });
    expect(authored.effect_digest).toBe(
      effectDigest('ASSESSMENT_CHANGE', DEF, body),
    );
    expect(
      semanticDigest('ASSESSMENT_CHANGE', DEF, { ...body, intent_id: ACTOR }),
    ).not.toBe(authored.effect_digest);
  });

  it('FR-005: a stale base becomes a 409 retained-intent refusal with the current definition version', async () => {
    const definition = jest.fn().mockResolvedValue(currentDefinition);
    const attempt = throwIfStaleOrRefused(
      { ok: false, refusal: 'STALE_BASE_VERSION' },
      authored,
      { definition },
    );
    await expect(attempt).rejects.toBeInstanceOf(AcademicStaleRefusalException);
    const error = (await attempt.catch(
      (e: unknown) => e,
    )) as AcademicStaleRefusalException;
    expect(error.getStatus()).toBe(409);
    expect(error.provenNoEffect).toBe(true);
    expect(error.getResponse()).toMatchObject({
      code: 'STALE_BASE_VERSION',
      details: {
        written: false,
        authored_intent: authored,
        current_version: {
          kind: 'ASSESSMENT_DEFINITION_VERSION',
          value: currentDefinition,
        },
      },
    });
  });

  it('FR-005: a stale policy becomes a 422 retained-intent refusal with the current policy version', async () => {
    const policy = jest.fn().mockResolvedValue({ id: POLICY_V2 });
    const error = (await throwIfStaleOrRefused(
      { ok: false, refusal: 'POLICY_STALE' },
      authored,
      { policy },
    ).catch((e: unknown) => e)) as AcademicStaleRefusalException;
    expect(error.getStatus()).toBe(422);
    expect(error.currentVersion).toEqual({
      kind: 'ASSESSMENT_POLICY_VERSION',
      value: { id: POLICY_V2 },
    });
  });

  it('FR-005: other refusals stay plain refusals with no retained body', async () => {
    const error = (await throwIfStaleOrRefused(
      { ok: false, refusal: 'COLLISION' },
      authored,
      {},
    ).catch((e: unknown) => e)) as AcademicStructureRefusalException;
    expect(error).not.toBeInstanceOf(AcademicStaleRefusalException);
    expect(error.getResponse()).not.toHaveProperty('details');
  });

  it('FR-005: the error envelope keeps the retained body for proven no-effect refusals', () => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({
          url: '/api/v1/academic/assessments/x',
          method: 'PUT',
          headers: {},
        }),
      }),
    };
    new HttpExceptionFilter().catch(
      new AcademicStaleRefusalException('STALE_BASE_VERSION', authored, {
        kind: 'ASSESSMENT_DEFINITION_VERSION',
        value: currentDefinition,
      }),
      host as never,
    );
    const payload = json.mock.calls[0][0];
    expect(payload.error.code).toBe('STALE_BASE_VERSION');
    expect(payload.error.details.authored_intent.effect_digest).toBe(
      authored.effect_digest,
    );
  });
});

describe('FR-005: grade-commit precondition (definition, policy, assignment)', () => {
  it('FR-005: fresh inputs pass and return the current definition and bound policy', async () => {
    const tx = gradeTx({});
    const result = await assertGradeCommitPreconditions(tx as never, input);
    expect(result.definition.version).toBe(1);
    expect(result.policy.id).toBe(POLICY_V1);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    const where = tx.assessment_definitions.findFirst.mock.calls[0][0].where;
    expect(where).toEqual({
      id: DEF,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    const vWhere =
      tx.assessment_definition_versions.findFirst.mock.calls[0][0].where;
    expect(vWhere).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('FR-005: no live assignment refuses NO_ASSIGNMENT before any version is read', async () => {
    const tx = gradeTx({ live: false });
    await expect(
      assertGradeCommitPreconditions(tx as never, input),
    ).rejects.toMatchObject({ refusal: 'NO_ASSIGNMENT' });
    expect(tx.assessment_definition_versions.findFirst).not.toHaveBeenCalled();
  });

  it('FR-005: a newer definition version refuses STALE_BASE_VERSION with the current version', async () => {
    const tx = gradeTx({ version: 2 });
    const error = (await assertGradeCommitPreconditions(
      tx as never,
      input,
    ).catch((e: unknown) => e)) as AcademicStaleRefusalException;
    expect(error.refusal).toBe('STALE_BASE_VERSION');
    expect(error.currentVersion).toMatchObject({
      kind: 'ASSESSMENT_DEFINITION_VERSION',
      value: { version: 2 },
    });
    expect(error.authoredIntent).toBe(authored);
  });

  it('FR-005: a different bound policy refuses POLICY_STALE with the bound version', async () => {
    const tx = gradeTx({ boundPolicy: POLICY_V2 });
    const error = (await assertGradeCommitPreconditions(
      tx as never,
      input,
    ).catch((e: unknown) => e)) as AcademicStaleRefusalException;
    expect(error.refusal).toBe('POLICY_STALE');
    expect(error.currentVersion).toMatchObject({
      kind: 'ASSESSMENT_POLICY_VERSION',
      value: { id: POLICY_V2 },
    });
  });

  it('FR-005: a foreign or unknown school or definition answers the identical not-found body', async () => {
    for (const tx of [
      gradeTx({ locked: false }),
      gradeTx({ identity: false }),
    ]) {
      const error = await assertGradeCommitPreconditions(
        tx as never,
        input,
      ).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(NotFoundException);
      expect((error as NotFoundException).getResponse()).toEqual(
        new NotFoundException('Academic record not found').getResponse(),
      );
    }
  });
});
