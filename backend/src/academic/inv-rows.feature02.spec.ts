// Feature 02 rows FR-004, FR-005, FR-006 proven through the real helpers (DB boundary mocked).
import { Prisma } from '@prisma/client';
import { effectDigest } from './academic-effect-intent.helper';
import {
  AcademicStaleRefusalException,
  authoredIntentOf,
} from './academic-stale-refusal.helper';
import { assertGradeCommitPreconditions } from './assessment-grade-commit-precondition.helper';
import { lockAssessmentsForGradeWrites } from '../grades/grades-assessment-write-lock.helper';
import {
  exactPercentage,
  maxMarksExactAtResponseEdge,
} from '../grades/grades-max-exact.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const DEF = '33333333-3333-4333-8333-333333333333';
const POLICY_V1 = '44444444-4444-4444-8444-444444444444';
const POLICY_V2 = '55555555-5555-4555-8555-555555555555';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const INTENT = '77777777-7777-4777-8777-777777777777';
const A = '88888888-8888-4888-8888-888888888888';

function tx(version: number, boundPolicy: string) {
  const policyRow = (id: string) => ({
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
  });
  return staffedAt(
    {
      $queryRaw: jest.fn().mockResolvedValue([{ id: SCHOOL }]),
      assessment_definitions: {
        findFirst: jest.fn().mockResolvedValue({
          id: DEF,
          organization_id: SCHOOL,
          period_id: 'p',
          subject_id: 's',
          cohort_id: 'c',
          component_key: 'test',
        }),
      },
      terms: {
        findFirst: jest.fn().mockResolvedValue({ academic_year_id: 'y' }),
      },
      class_subjects: { findFirst: jest.fn().mockResolvedValue({ id: 'cs' }) },
      assessment_definition_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'ver',
          version,
          supersedes_version: null,
          policy_version_id: boundPolicy,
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

const body = { intent_id: INTENT, base_version: 1, max_score: '20' };
const authored = authoredIntentOf('ASSESSMENT_CHANGE', DEF, body);
const input = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  definitionId: DEF,
  baseDefinitionVersion: 1,
  basePolicyVersionId: POLICY_V1,
  committingActorId: ACTOR,
  authored,
};

describe('feature 02 INV rows', () => {
  it('INV-TENANCY-001 FR-004: every scoped read in the grade-commit precondition carries tenant_id and the school leaf organization_id', async () => {
    const t = tx(1, POLICY_V1);
    await assertGradeCommitPreconditions(t as never, input);
    for (const model of [
      t.assessment_definitions,
      t.assessment_definition_versions,
      t.assessment_policy_versions,
    ]) {
      expect(model.findFirst.mock.calls.length).toBeGreaterThan(0);
      for (const [args] of model.findFirst.mock.calls) {
        expect(args.where.tenant_id).toBe(TENANT);
        expect(args.where.organization_id).toBe(SCHOOL);
      }
    }
    for (const [args] of t.class_subjects.findFirst.mock.calls) {
      expect(args.where.tenant_id).toBe(TENANT);
    }
    const lock = t.$queryRaw.mock.calls[0];
    expect(lock.slice(1)).toEqual([SCHOOL, TENANT]);
  });

  it('INV-CONC-019 INV-CONC-008 FR-005: a stale base or policy between draft and commit is refused retaining the authored intent, current version and effect digest', async () => {
    const stale = (await assertGradeCommitPreconditions(
      tx(2, POLICY_V1) as never,
      input,
    ).catch((e: unknown) => e)) as AcademicStaleRefusalException;
    expect(stale).toBeInstanceOf(AcademicStaleRefusalException);
    expect(stale.refusal).toBe('STALE_BASE_VERSION');
    expect(stale.currentVersion).toMatchObject({ value: { version: 2 } });
    expect(stale.authoredIntent).toBe(authored);
    const policyStale = (await assertGradeCommitPreconditions(
      tx(1, POLICY_V2) as never,
      input,
    ).catch((e: unknown) => e)) as AcademicStaleRefusalException;
    expect(policyStale.refusal).toBe('POLICY_STALE');
    expect(policyStale.currentVersion).toMatchObject({
      value: { id: POLICY_V2 },
    });
    expect(authored.effect_digest).toBe(
      effectDigest('ASSESSMENT_CHANGE', DEF, body),
    );
    expect(authored.effect_digest).not.toBe(
      effectDigest('ASSESSMENT_CHANGE', DEF, { ...body, max_score: '25' }),
    );
    await expect(
      assertGradeCommitPreconditions(tx(1, POLICY_V1) as never, input),
    ).resolves.toMatchObject({ definition: { version: 1 } });
  });

  it('INV-TRUTH-026 FR-006: maxima and percentages are exact decimals, with no binary-float error and decimal strings on the wire', async () => {
    const lockTx = (exact: string) =>
      ({
        $queryRaw: jest
          .fn()
          .mockResolvedValue([
            { id: A, status: 'draft', max_marks: 20, max_marks_exact: exact },
          ]),
      }) as unknown as Prisma.TransactionClient;
    const ok = await lockAssessmentsForGradeWrites(lockTx('20.1000'), TENANT, [
      { assessmentId: A, marksObtained: 20.1 },
    ]);
    expect(ok.get(A)?.exact.toFixed(4)).toBe('20.1000');
    await expect(
      lockAssessmentsForGradeWrites(lockTx('20.1000'), TENANT, [
        { assessmentId: A, marksObtained: 20.1001 },
      ]),
    ).rejects.toBeDefined();
    expect(exactPercentage('0.3', new Prisma.Decimal('0.1')).toString()).toBe(
      '300',
    );
    expect(
      exactPercentage('17', new Prisma.Decimal('20'))
        .mul('30')
        .div(100)
        .toString(),
    ).toBe('25.5');
    expect(
      maxMarksExactAtResponseEdge(new Prisma.Decimal('0.1').add('0.2')),
    ).toBe('0.3000');
  });
});
