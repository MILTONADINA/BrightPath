// Feature 62 anchor imports (FR-007 BP-BLUEPRINT-0499-001; D3).
import * as rules62 from '../institution-rules/institution-rules.spec-fixture';
import { TvetCertificationDecisionService } from './tvet-certification-decision.service';
import { queryCompetencyProgressCounts } from './tvet-assessments.helpers';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertCompetencyProgressTarget } from './tvet-assessment-read-helper';
import {
  assertLogbookEntryOwnedBySelf,
  isStudentOnlyCaller,
  ownerContext,
  resolveAttachmentCreateData,
} from './tvet-attachments.helpers';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';

describe('TVET attachment scope edges', () => {
  it('does not treat a service caller with no roles as a student identity', () => {
    expect(isStudentOnlyCaller([])).toBe(false);
  });

  it('deduplicates explicit school rows while retaining tenant-wide authority', () => {
    expect(
      ownerContext({
        user: { sub: 'user-1', tenant_id: TENANT },
        userRoles: ['teacher'],
        authorizedRoleRows: [
          { role: 'teacher', organization_id: SCHOOL },
          { role: 'teacher', organization_id: SCHOOL },
          { role: 'admin', organization_id: null },
        ],
      }),
    ).toEqual({
      userId: 'user-1',
      userRoles: ['teacher'],
      tenantId: TENANT,
      organizationScope: { tenantWide: true, organizationIds: [SCHOOL] },
    });
  });

  it('hides a missing logbook row from a student-only caller', async () => {
    await expect(
      assertLogbookEntryOwnedBySelf(
        {
          attachment_logbooks: {
            findFirst: jest.fn().mockResolvedValue(null),
          },
        } as unknown as PrismaService,
        { userId: 'student-user', userRoles: ['student'], tenantId: TENANT },
        'logbook-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a create target outside the route-authorizing school before enrollment lookup', async () => {
    const enrollmentFind = jest.fn();
    await expect(
      resolveAttachmentCreateData(
        {
          students: { findFirst: jest.fn().mockResolvedValue(null) },
          student_program_enrollments: { findFirst: enrollmentFind },
        } as unknown as PrismaService,
        {
          student_id: 'student-1',
          tenant_id: TENANT,
          company_name: 'Industrial Partner',
          start_date: '2026-08-25',
          end_date: '2026-08-26',
        },
        { tenantWide: false, organizationIds: [SCHOOL] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(enrollmentFind).not.toHaveBeenCalled();
  });
});

describe('TVET competency progress target pairing', () => {
  function prismaWith(
    student: { organization_id: string } | null,
    program: { organization_id: string } | null,
  ): PrismaService {
    return {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL }]),
      },
      students: { findFirst: jest.fn().mockResolvedValue(student) },
      programs: { findFirst: jest.fn().mockResolvedValue(program) },
    } as unknown as PrismaService;
  }

  it('distinguishes missing students, missing programs, and cross-school programs', async () => {
    await expect(
      assertCompetencyProgressTarget(
        prismaWith(null, { organization_id: SCHOOL }),
        TENANT,
        'student-1',
        'program-1',
        'admin-1',
      ),
    ).rejects.toThrow('Student not found');

    await expect(
      assertCompetencyProgressTarget(
        prismaWith({ organization_id: SCHOOL }, null),
        TENANT,
        'student-1',
        'program-1',
        'admin-1',
      ),
    ).rejects.toThrow('Program not found');

    await expect(
      assertCompetencyProgressTarget(
        prismaWith(
          { organization_id: SCHOOL },
          { organization_id: 'school-b' },
        ),
        TENANT,
        'student-1',
        'program-1',
        'admin-1',
      ),
    ).rejects.toThrow('Program not found for student school');
  });
});

// Spec: features/feature-62-institution-model.md FR-007 (BP-BLUEPRINT-0499-001),
// Test Coverage Map row D3. Written, not run (owner order 2026-11-10).
describe('BP-BLUEPRINT-0499-001', () => {
  const ASSESSMENT = '77777777-7777-4777-8777-777777777777';

  /** The rules double plus a leaf-predicated competency_assessments delegate. */
  function decisionHarness(theory: string | null, practical: string | null) {
    const rules = rules62.buildRules();
    const row: Record<string, unknown> = {
      id: ASSESSMENT,
      tenant_id: rules62.TENANT,
      theory_result: theory,
      practical_result: practical,
      overall_result: 'not_yet_competent',
      certification_rule_version_id: null,
      certification_organization_id: null,
      certification_outcome: null,
      certification_result_term: null,
      certification_missing_evidence: null,
      certification_decided_at: null,
      certification_intent_id: null,
      competency_units: { program_id: rules62.TVET_PROGRAMME },
    };
    const inLeaf = (where: Record<string, any>) =>
      where.id === ASSESSMENT &&
      where.tenant_id === rules62.TENANT &&
      where.competency_units?.programs?.tenant_id === rules62.TENANT &&
      where.competency_units?.programs?.organization_id === rules62.SCHOOL;
    const assessments = {
      findFirst: jest.fn(async ({ where }: { where: Record<string, any> }) =>
        inLeaf(where) ? { ...row } : null,
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, any>;
          data: Record<string, unknown>;
        }) => {
          if (where.id !== ASSESSMENT || where.tenant_id !== rules62.TENANT)
            return { count: 0 };
          if (row.certification_rule_version_id !== null) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
    };
    (
      rules.prisma as unknown as Record<string, unknown>
    ).competency_assessments = assessments;
    return {
      rules,
      row,
      assessments,
      service: new TvetCertificationDecisionService(rules.prisma),
    };
  }

  async function seedRule(rules: ReturnType<typeof rules62.buildRules>) {
    const regulator = await rules.regulator.appendVersion(
      rules62.ctx,
      rules62.REGULATOR,
      {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        base_version_no: 0,
        regulator_name: 'Fixture regulator (Ghana)',
        jurisdiction_country: 'GH',
        effective_from: '2026-01-01',
        source_document_ref: 'reviewed-source/regulator/2026',
      },
    );
    const vocabulary = await rules.vocabulary.appendVersion(
      rules62.ctx,
      rules62.ACCREDITOR_A,
      {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        base_version_no: 0,
        accreditor_name: 'Fixture accreditor',
        source_document_ref: 'reviewed-source/accreditor/2026',
        competencies: [{ code: 'U1', title: 'Unit one', status: 'active' }],
        result_terms: [
          { term: 'met', label: 'Met' },
          { term: 'unmet', label: 'Not met' },
          { term: 'certified', label: 'Certified' },
          { term: 'not_certified', label: 'Not certified' },
        ],
      },
    );
    const rule = await rules.certification.appendVersion(
      rules62.ctx,
      rules62.TVET_PROGRAMME,
      {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        base_version_no: 0,
        source_document_ref: 'reviewed-source/programme-rule/2026',
        regulator_authority_version_id: regulator.id,
        accreditor_vocabulary_version_id: vocabulary.id,
        // Not "theory AND practical both competent": theory alone suffices.
        composition_rule: {
          operator: 'any_of',
          components: [
            { evidence: 'theory', satisfying_terms: ['met'] },
            { evidence: 'practical', satisfying_terms: ['met'] },
          ],
          award_term: 'certified',
          not_awarded_term: 'not_certified',
        },
      },
    );
    return { regulator, vocabulary, rule };
  }

  it('BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default', async () => {
    // 1. The decision is bound to the exact selected rule, regulator and vocabulary.
    const h = decisionHarness('met', 'unmet');
    const { regulator, vocabulary, rule } = await seedRule(h.rules);
    const intentId = rules62.intent();
    const decision = await h.service.record(rules62.ctx, ASSESSMENT, {
      organization_id: rules62.SCHOOL,
      intent_id: intentId,
      certification_rule_version_id: rule.id,
    });
    expect(decision).toMatchObject({
      outcome: 'awarded',
      result_term: 'certified',
      certification_rule_version_id: rule.id,
      regulator_authority_version_id: regulator.id,
      accreditor_vocabulary_version_id: vocabulary.id,
      replayed: false,
    });
    expect(JSON.stringify(decision)).not.toMatch(/NITA|KE\b|competent/);
    expect(h.row).toMatchObject({
      certification_organization_id: rules62.SCHOOL,
      certification_rule_version_id: rule.id,
      certification_outcome: 'awarded',
      certification_decided_by: rules62.USER,
      certification_intent_id: intentId,
    });
    expect(h.rules.tables.audit_logs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'competency_assessment.certification.decided',
          tenant_id: rules62.TENANT,
          school_id: rules62.SCHOOL,
        }),
      ]),
    );

    // 2. The same intent replays; another decision on the same assessment is 409.
    await expect(
      h.service.record(rules62.ctx, ASSESSMENT, {
        organization_id: rules62.SCHOOL,
        intent_id: intentId,
        certification_rule_version_id: rule.id,
      }),
    ).resolves.toMatchObject({
      replayed: true,
      regulator_authority_version_id: regulator.id,
    });
    await rules62.expectCode(
      h.service.record(rules62.ctx, ASSESSMENT, {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        certification_rule_version_id: rule.id,
      }),
      'INSTITUTION.RULE_VERSION.CONFLICT',
      409,
    );

    // 3. No selected rule version: refused, never a regulator or composition default.
    const unbound = decisionHarness('competent', 'competent');
    await seedRule(unbound.rules);
    await rules62.expectCode(
      unbound.service.record(rules62.ctx, ASSESSMENT, {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        certification_rule_version_id: undefined as unknown as string,
      }),
      'INSTITUTION.AUTHORITY.REQUIRED',
      422,
    );
    expect(unbound.assessments.updateMany).not.toHaveBeenCalled();
    expect(unbound.row.certification_rule_version_id).toBeNull();

    // 4. The legacy 'competent' label is not evidence in the selected vocabulary.
    const legacy = decisionHarness('competent', 'competent');
    const legacyRule = await seedRule(legacy.rules);
    await rules62.expectCode(
      legacy.service.record(rules62.ctx, ASSESSMENT, {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        certification_rule_version_id: legacyRule.rule.id,
      }),
      'INSTITUTION.RULE.INVALID',
      422,
    );

    // 5. Another leaf never reaches the assessment.
    const other = decisionHarness('met', 'met');
    const otherRule = await seedRule(other.rules);
    await expect(
      other.service.record(rules62.otherLeafCtx, ASSESSMENT, {
        organization_id: rules62.OTHER_SCHOOL,
        intent_id: rules62.intent(),
        certification_rule_version_id: otherRule.rule.id,
      }),
    ).rejects.toMatchObject({ status: 404 });

    // 6. The progress summary counts only bound rule decisions, never overall_result.
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ awarded: 1, not_awarded: 0, assessed: 3 }]);
    const prisma = {
      competency_units: { count: jest.fn().mockResolvedValue(4) },
      $queryRaw: queryRaw,
    };
    const counts = await queryCompetencyProgressCounts(
      prisma as never,
      rules62.TENANT,
      ASSESSMENT,
      rules62.TVET_PROGRAMME,
    );
    expect(counts).toEqual({
      totalUnits: 4,
      competentUnits: 1,
      notYetCompetent: 0,
      uncertifiedUnits: 2,
      notAssessed: 1,
    });
    const sqlText = (queryRaw.mock.calls[0][0] as { sql: string }).sql;
    expect(sqlText).not.toMatch(/overall_result/);
    expect(sqlText).toMatch(/certification_rule_versions/);
    expect(sqlText).toMatch(
      /rule_id IS NOT NULL AND latest\.outcome = 'awarded'/,
    );
  });
});
