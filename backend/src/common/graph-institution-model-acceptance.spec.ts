// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md, Test Coverage Map D5 rows
// (SC-001): one acceptance case per Gherkin scenario, proved through the real
// services with the feature's existing spec fixtures. Written, not run (owner
// order 2026-11-10).
//
// The registration-preparation scenario exercises the service as it behaves
// once its profile row is admitted; production keeps it disabled (O-62-5), so
// the flag is overridden for this file only, exactly as US-62.8 does.
jest.mock(
  '../common/capabilities/institution-model-tertiary.capabilities',
  () => ({
    ...jest.requireActual(
      '../common/capabilities/institution-model-tertiary.capabilities',
    ),
    PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED: true,
  }),
);

// The live duty behind the structure lock, held at school A.
jest.mock('../auth/role-grants/school-capability-schools.helper', () => ({
  schoolsHolding: jest.fn(() =>
    Promise.resolve([
      jest.requireActual<{ SCHOOL_A: string }>(
        '../university/university-tertiary.spec-fixture',
      ).SCHOOL_A,
    ]),
  ),
}));

import { overrideInstitutionAuthorityForTest } from '../organization/organization-authority.spec-fixture';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertCurrentAssignment,
} from './capabilities/institution-model-authority.capabilities';
import * as im from '../institution-model/institution-model.spec-fixture';
import type { RecordOutcomeApprovalDto } from '../institution-model/dto/institution-model.dto';
import { DEFAULT_INSTITUTION_ACTIVATION_SOURCE } from '../organization/organization-activation-applicability.helper';
import * as org from '../organization/organization-institutions-spec-fixture';
import * as auth from '../organization/organization-authority.spec-fixture';
import { OrganizationNetworkReportsService } from '../organization/organization-network-reports.service';
import { OrganizationMerchantBindingsService } from '../organization/organization-merchant-bindings.service';
import { OrganizationCommunicationCompositionsService } from '../organization/organization-communication-compositions.service';
import { OrganizationStaffAssignmentsService } from '../organization/organization-staff-assignments.service';
import {
  assertPaymentInitiationBinding,
  reconciliationMerchantIdentity,
} from '../organization/organization-merchant-binding.helper';
import * as rulesFx from '../institution-rules/institution-rules.spec-fixture';
import {
  assertCompetencyUsableForNewAssessment,
  evaluateCertification,
  gradeFromCurriculumRule,
} from '../institution-rules/institution-rules-decision.helper';
import { selectedCertificationInputs } from '../institution-rules/institution-rules-selection.helper';
import type { CurriculumRule } from '../institution-rules/institution-rules-shapes.helper';
import * as tert from '../university/university-tertiary.spec-fixture';
import { UniversityFacultyService } from '../university/university-faculty.service';
import { UniversityDepartmentsService } from '../university/university-departments.service';
import { UniversityFacultyVersionsService } from '../university/university-faculty-versions.service';
import { UniversityDepartmentVersionsService } from '../university/university-department-versions.service';
import { UniversityAppointmentsService } from '../university/university-appointments.service';
import { UniversityProfessionalRegistrationService } from '../university/university-professional-registration.service';
import { assertCurrentOffice } from '../university/university-office-fact.helper';
import { deriveVerification } from '../university/university-registration-readiness.helper';
import { PREPARATION_ONLY_LABEL } from '../university/dto/university-professional-registration.dto';

const uuid = (prefix: string, n: number) =>
  `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;

// ------------------------------------------------------------- helpers

/** Faculty versions table honouring the (stable_id, version_no) and intent keys. */
function facultyTable() {
  const prisma = tert.tertiaryPrisma();
  const rows: ReturnType<typeof tert.facultyVersionRow>[] = [];
  prisma.faculties.findFirst.mockResolvedValue({
    id: tert.FACULTY,
    organization_id: tert.SCHOOL_A,
  });
  prisma.faculty_versions.findFirst.mockImplementation(({ where, orderBy }) => {
    const match = rows.filter((r) =>
      Object.entries(where).every(
        ([k, v]) => (r as Record<string, unknown>)[k] === v,
      ),
    );
    if (orderBy) match.sort((a, b) => b.version_no - a.version_no);
    return Promise.resolve(match[0] ?? null);
  });
  prisma.faculty_versions.create.mockImplementation(({ data }) => {
    if (
      rows.some(
        (r) =>
          r.version_no === data.version_no || r.intent_id === data.intent_id,
      )
    ) {
      return Promise.reject(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
    }
    const row = tert.facultyVersionRow({
      ...data,
      id: tert.intent(8000 + rows.length),
    });
    rows.push(row);
    return Promise.resolve(row);
  });
  return { prisma, rows };
}

/** A faculty row stored in school B, returned only when the predicate admits B. */
function prismaWithFacultyInSchoolB() {
  const prisma = tert.tertiaryPrisma();
  const admitsB = (where: { organization_id?: { in?: string[] } }) =>
    where.organization_id?.in?.includes(tert.SCHOOL_B) ?? false;
  prisma.faculties.findFirst.mockImplementation(({ where }) =>
    Promise.resolve(
      where.id === tert.FACULTY &&
        where.tenant_id === tert.TENANT &&
        admitsB(where)
        ? {
            id: tert.FACULTY,
            organization_id: tert.SCHOOL_B,
            faculty_code: 'SCI',
          }
        : null,
    ),
  );
  return prisma;
}

function appointmentFixture(
  opts: { qualified?: boolean; assignment?: boolean } = {},
) {
  const prisma = tert.tertiaryPrisma();
  prisma.faculty_versions.findFirst
    .mockResolvedValueOnce({
      stable_id: tert.FACULTY,
      publication_state: 'published',
    })
    .mockResolvedValueOnce({ id: tert.intent(1) });
  prisma.staff.findFirst.mockResolvedValue({ id: tert.STAFF });
  prisma.academic_office_appointments.create.mockImplementation(({ data }) =>
    Promise.resolve({
      id: tert.intent(2),
      created_at: new Date(),
      ended_at: null,
      ended_by: null,
      end_reason: null,
      ...data,
    }),
  );
  const reader = {
    currentAssignment: jest.fn().mockResolvedValue(
      opts.assignment === false
        ? null
        : {
            id: tert.intent(3),
            effectiveFrom: new Date(0),
            effectiveTo: null,
          },
    ),
  };
  const policy = {
    evaluate: jest.fn().mockResolvedValue({
      qualified: opts.qualified ?? true,
      conflictFree: true,
      policyRef: 'p1',
    }),
  };
  const service = new UniversityAppointmentsService(
    prisma as unknown as PrismaService,
    tert.allowAllGrants(),
    policy,
    reader,
  );
  return { prisma, service, reader };
}

const appointmentDto = (extra: Record<string, unknown> = {}) => ({
  organization_id: tert.SCHOOL_A,
  intent_id: tert.intent(4),
  office_code: 'DEAN' as const,
  unit_kind: 'faculty' as const,
  unit_version_id: tert.intent(1),
  staff_id: tert.STAFF,
  effective_from: '2026-01-01T00:00:00Z',
  ...extra,
});

// merchant binding fixture (FR-013/FR-014 grants are test-only overrides)
const MAKER = uuid('50000000', 901);
const APPROVER = uuid('50000000', 902);
const OP = 'sandbox.collect';
const maker = {
  tenantId: auth.TENANT,
  userId: MAKER,
  secondFactorVerified: true,
};
const approver = {
  tenantId: auth.TENANT,
  userId: APPROVER,
  secondFactorVerified: true,
};
let seq = 950;
const next = () => uuid('50000000', ++seq);
const merchantSetup = (admitted: string[] = [OP]) => {
  const restoreGrants = overrideInstitutionAuthorityForTest(
    {
      [OPS.MERCHANT_BINDING_PROPOSE]: ['bursar'],
      [OPS.MERCHANT_BINDING_APPROVE]: ['principal'],
      [OPS.MERCHANT_BINDING_REVOKE]: ['principal'],
    },
    admitted,
  );
  const prisma = auth.createAuthorityPrisma();
  auth.grantRole(prisma, MAKER, auth.LEAF_A, 'bursar');
  auth.grantRole(prisma, APPROVER, auth.LEAF_A, 'principal');
  return {
    prisma,
    service: new OrganizationMerchantBindingsService(prisma),
    restoreGrants,
  };
};
const propose = (
  account = 'acct-11112222',
  environment: 'sandbox' | 'production' = 'sandbox',
) => ({
  organization_id: auth.LEAF_A,
  intent_id: next(),
  provider_operation_id: OP,
  environment,
  merchant_owner_ref: 'owner-001',
  merchant_account_ref: account,
});
const approval = (digest: string, extra: Record<string, unknown> = {}) => ({
  organization_id: auth.LEAF_A,
  intent_id: next(),
  reviewed_digest: digest,
  owner_verified: true,
  owner_verification_ref: 'kyc-1',
  ...extra,
});
const initiation = (
  bindingId: string,
  extra: Record<string, unknown> = {},
) => ({
  tenantId: auth.TENANT,
  organizationId: auth.LEAF_A,
  bindingId,
  providerOperationId: OP,
  environment: 'sandbox',
  merchantAccountRef: 'acct-11112222',
  ...extra,
});

// ------------------------------------------------------------ scenarios

describe('graph institution-model acceptance', () => {
  let restore: (() => void) | undefined;
  afterEach(() => {
    restore?.();
    restore = undefined;
  });

  it('BP-BLUEPRINT-0493-AC-001: Approving registration does not approve research, transcript, exams or TVET', async () => {
    const model = im.buildInstitutionModel();
    const approval = (
      intent: string,
      over: Partial<RecordOutcomeApprovalDto> = {},
    ): RecordOutcomeApprovalDto => ({
      organization_id: im.SCHOOL,
      intent_id: intent,
      outcome: 'registration',
      scope: 'outcome',
      status: 'approved',
      ...over,
    });
    // Given a university registration workflow is approved
    await model.approvals.recordApproval(
      im.schoolCtx,
      approval(uuid('84000000', 1)),
    );
    await expect(
      model.approvals.accessFor(im.schoolCtx, 'registration'),
    ).resolves.toMatchObject({
      allowed: true,
      refusal: null,
    });
    // When research, transcript, exams and TVET competency are inspected
    for (const outcome of [
      'research',
      'transcript',
      'exams',
      'tvet_competency',
    ] as const) {
      await expect(
        model.approvals.accessFor(im.schoolCtx, outcome),
      ).resolves.toMatchObject({
        allowed: false,
        refusal: 'outcome_not_approved',
      });
    }
    // And none inherits approval from the institution family
    await model.approvals.recordApproval(
      im.schoolCtx,
      approval(uuid('84000000', 2), { outcome: 'research', scope: 'family' }),
    );
    await expect(
      model.approvals.accessFor(im.schoolCtx, 'research'),
    ).resolves.toMatchObject({
      allowed: false,
      refusal: 'family_inheritance_refused',
    });
    await expect(
      model.approvals.accessFor(im.schoolCtx, 'registration'),
    ).resolves.toMatchObject({
      allowed: true,
    });
  });

  it('BP-BLUEPRINT-0494-AC-001: Classification cannot be promoted without matrix evidence', async () => {
    const model = im.buildInstitutionModel();
    const claim = (intent: string, over: Record<string, unknown>) => ({
      organization_id: im.SCHOOL,
      intent_id: intent,
      claim_id: `CLAIM-${intent.slice(-4)}`,
      source_class: 'sketch' as const,
      source_trace: ['BLUEPRINT.md#chapter-19'],
      ...over,
    });
    // When the sketch is labelled implemented or the candidate approved without evidence
    await expect(
      model.claims.recordClaim(
        im.schoolCtx,
        claim(uuid('85000000', 1), {
          requested_status: 'implemented',
        }) as never,
      ),
    ).rejects.toMatchObject({
      response: { refusal: 'sketch_cannot_be_promoted' },
    });
    await expect(
      model.claims.recordClaim(
        im.schoolCtx,
        claim(uuid('85000000', 2), {
          source_class: 'candidate',
          requested_status: 'approved',
        }) as never,
      ),
    ).rejects.toMatchObject({
      response: { refusal: 'matrix_evidence_required' },
    });
    expect(model.rowsOf('institution_source_claims')).toHaveLength(0);
    // And classification and authority replay runs over a stored legacy promotion
    model.rowsOf('institution_source_claims').push({
      id: 'legacy-1',
      _seq: 0,
      tenant_id: im.TENANT,
      organization_id: im.SCHOOL,
      claim_id: 'LEGACY-SKETCH',
      source_class: 'sketch',
      source_trace: ['BLUEPRINT.md#legacy-table'],
      requested_status: 'implemented',
      matrix_evidence_ref: null,
      created_at: new Date('2026-01-01T00:00:00Z'),
    });
    const replay = await model.claims.replay(im.schoolCtx, 100, 1);
    // Then the promotion is refused And the source trace is kept
    expect(replay.refusals).toEqual([
      {
        claim_id: 'LEGACY-SKETCH',
        refusal: 'sketch_cannot_be_promoted',
        source_class: 'sketch',
      },
    ]);
    expect(model.rowsOf('institution_source_claims')[0]).toMatchObject({
      source_trace: ['BLUEPRINT.md#legacy-table'],
    });
  });

  it('BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing', async () => {
    const tiers = ['university', 'tvet'].map(
      (t) => `institution_model.tier.${t}`,
    );
    const s = org.buildServices(
      org.OWNER_TENANT_WIDE,
      org.activationSource([...org.ALL_SETUP_OPERATIONS, ...tiers]),
    );
    const leaf = (
      await s.institutions.create(
        org.actor,
        org.createDto({ institution_type: 'SECONDARY' }),
        'k-0495',
      )
    ).organization_id;
    const intents = [
      '12121212-1212-4212-8212-121212121212',
      '13131313-1313-4313-8313-131313131314',
    ];
    for (const [i, institution_type] of (
      ['UNIVERSITY', 'TVET'] as const
    ).entries()) {
      await s.taxonomy.append(
        org.actor,
        leaf,
        { intent_id: intents[i], base_version_no: i + 1, institution_type },
        `k-0495-${institution_type}`,
      );
      for (const op of [
        'discovery.institutions',
        'records.read',
        'records.export',
        'jobs.run',
        'providers.dispatch',
      ]) {
        expect(
          (await s.taxonomy.operationAccess(org.actor, leaf, op)).allowed,
        ).toBe(false);
      }
    }
    // With the production source nothing is admitted and nothing is read.
    const prod = org.buildServices(
      org.OWNER_TENANT_WIDE,
      DEFAULT_INSTITUTION_ACTIVATION_SOURCE,
    );
    await expect(
      prod.institutions.create(org.actor, org.createDto(), 'k-prod'),
    ).rejects.toMatchObject({
      status: 404,
      code: 'RELEASE.OPERATION.DISABLED',
    });
    expect(prod.calls).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0496-AC-001: A university is still one school leaf', async () => {
    const s = org.buildServices(
      org.OWNER_TENANT_WIDE,
      org.activationSource([
        ...org.ALL_SETUP_OPERATIONS,
        'institution_model.tier.university',
      ]),
    );
    const out = await s.institutions.create(
      org.actor,
      org.createDto({ institution_type: 'UNIVERSITY' }),
      'k-0496',
    );
    expect(out.organization_type).toBe('school');
    expect(new Set(s.tables.organizations.map((o) => o.type))).toEqual(
      new Set(['group', 'school']),
    );
    expect(
      s.tables.schools.filter((r) => r.organization_id === out.organization_id),
    ).toHaveLength(1);
    expect(s.tables.schools.every((r) => r.tenant_id === org.TENANT)).toBe(
      true,
    );
    expect(out.taxonomy.institution_type).toBe('UNIVERSITY');
  });

  it('BP-BLUEPRINT-0497-AC-001: Policy follows the subject, not the institution type', async () => {
    const at = new Date('2026-06-01T00:00:00Z');
    const enrolled = { kind: 'student', active: true };
    const s = org.buildServices(
      org.OWNER_TENANT_WIDE,
      org.activationSource([
        ...org.ALL_SETUP_OPERATIONS,
        'institution_model.tier.university',
      ]),
    );
    const university = (
      await s.institutions.create(
        org.actor,
        org.createDto({ institution_type: 'UNIVERSITY' }),
        'k1',
      )
    ).organization_id;
    const school = (
      await s.institutions.create(
        org.actor,
        org.createDto({
          intent_id: '15151515-1515-4515-8515-151515151515',
          name: 'School',
          institution_type: 'SECONDARY',
        }),
        'k2',
      )
    ).organization_id;
    await s.policy.publish(org.actor, university, org.completePolicy(), 'p1');
    await s.policy.publish(
      org.actor,
      school,
      org.completePolicy({ intent_id: '16161616-1616-4616-8616-161616161616' }),
      'p2',
    );
    // Given a minor enrolled in a tertiary profile
    const minor = await s.policy.resolveForSubject(
      org.actor,
      university,
      {
        dateOfBirth: new Date('2009-09-01T00:00:00Z'),
        relationship: enrolled,
        guardianGrant: { active: true },
      },
      at,
    );
    expect(minor).toMatchObject({
      resolved: true,
      is_minor: true,
      guardian_required: true,
      guardian_access: 'allowed',
    });
    const minorWithoutGuardian = await s.policy.resolveForSubject(
      org.actor,
      university,
      {
        dateOfBirth: new Date('2009-09-01T00:00:00Z'),
        relationship: enrolled,
        guardianGrant: null,
      },
      at,
    );
    expect(minorWithoutGuardian).toMatchObject({
      resolved: true,
      guardian_requirement_met: false,
    });
    // And an adult without a guardian grant in a school profile
    const adult = await s.policy.resolveForSubject(
      org.actor,
      school,
      {
        dateOfBirth: new Date('2006-01-01T00:00:00Z'),
        relationship: enrolled,
        guardianGrant: null,
      },
      at,
    );
    expect(adult).toMatchObject({
      resolved: true,
      is_minor: false,
      guardian_required: false,
      guardian_access: 'denied',
      notify_guardian_of_absence: false,
    });
  });

  it('BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies', async () => {
    const rules = rulesFx.buildRules();
    const vocab = (
      accreditor: string,
      name: string,
      code: string,
      terms: [string, string],
    ) =>
      rules.vocabulary.appendVersion(rulesFx.ctx, accreditor, {
        organization_id: rulesFx.SCHOOL,
        intent_id: rulesFx.intent(),
        base_version_no: 0,
        accreditor_name: name,
        source_document_ref: `src/${name}`,
        competencies: [{ code, title: code, status: 'active' }],
        result_terms: terms.map((term) => ({ term, label: term })),
      });
    // Given accreditor A and accreditor B with different vocabularies
    const vocabA = await vocab(rulesFx.ACCREDITOR_A, 'Accreditor A', 'A1', [
      'meets',
      'below',
    ]);
    const vocabB = await vocab(rulesFx.ACCREDITOR_B, 'Accreditor B', 'B1', [
      'awarded',
      'withheld',
    ]);
    // Then exact versions are preserved
    expect(vocabA.result_terms.map((t) => t.term)).toEqual(['meets', 'below']);
    expect(vocabB.result_terms.map((t) => t.term)).toEqual([
      'awarded',
      'withheld',
    ]);
    expect(vocabA.id).not.toBe(vocabB.id);
    const selectedA = {
      id: vocabA.id,
      competencies: [{ code: 'A1', title: 'A1', status: 'active' as const }],
      result_terms: vocabA.result_terms,
    };
    expect(
      assertCompetencyUsableForNewAssessment(selectedA as never, 'A1').code,
    ).toBe('A1');
    // When an assessment is recorded against B's rule with missing evidence
    const regulator = await rules.regulator.appendVersion(
      rulesFx.ctx,
      rulesFx.REGULATOR,
      {
        organization_id: rulesFx.SCHOOL,
        intent_id: rulesFx.intent(),
        base_version_no: 0,
        regulator_name: 'Fixture regulator',
        jurisdiction_country: 'RW',
        effective_from: '2026-02-01',
        source_document_ref: 'src/regulator',
      },
    );
    const rule = await rules.certification.appendVersion(
      rulesFx.ctx,
      rulesFx.TVET_PROGRAMME,
      {
        organization_id: rulesFx.SCHOOL,
        intent_id: rulesFx.intent(),
        base_version_no: 0,
        source_document_ref: 'src/rule',
        regulator_authority_version_id: regulator.id,
        accreditor_vocabulary_version_id: vocabB.id,
        composition_rule: {
          operator: 'all_of',
          components: [
            { evidence: 'practical', satisfying_terms: ['awarded'] },
          ],
          award_term: 'awarded',
          not_awarded_term: 'withheld',
        },
      },
    );
    const inputs = await selectedCertificationInputs(
      rules.prisma,
      rulesFx.ctx,
      rulesFx.TVET_PROGRAMME,
      rule.id,
    );
    expect(inputs.vocabulary.id).toBe(vocabB.id);
    // And missing evidence is not translated into a universal pass label
    const missing = evaluateCertification({ ...inputs, evidence: {} });
    expect(missing).toMatchObject({
      outcome: 'evidence_missing',
      result_term: null,
      missing_evidence: ['practical'],
    });
    // And A's vocabulary term is never accepted for B's rule
    expect(() =>
      evaluateCertification({
        ...inputs,
        evidence: { practical: { term: 'meets' } },
      }),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'INSTITUTION.RULE.INVALID' }),
      }),
    );
  });

  it('BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default', async () => {
    const rules = rulesFx.buildRules();
    // Given a non-Kenyan regulator and a different theory/practical composition
    const regulator = await rules.regulator.appendVersion(
      rulesFx.ctx,
      rulesFx.REGULATOR,
      {
        organization_id: rulesFx.SCHOOL,
        intent_id: rulesFx.intent(),
        base_version_no: 0,
        regulator_name: 'Fixture regulator (non-Kenyan)',
        jurisdiction_country: 'GH',
        effective_from: '2026-01-01',
        source_document_ref: 'reviewed-source/regulator/2026',
      },
    );
    const vocabulary = await rules.vocabulary.appendVersion(
      rulesFx.ctx,
      rulesFx.ACCREDITOR_A,
      {
        organization_id: rulesFx.SCHOOL,
        intent_id: rulesFx.intent(),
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
      rulesFx.ctx,
      rulesFx.TVET_PROGRAMME,
      {
        organization_id: rulesFx.SCHOOL,
        intent_id: rulesFx.intent(),
        base_version_no: 0,
        source_document_ref: 'reviewed-source/programme-rule/2026',
        regulator_authority_version_id: regulator.id,
        accreditor_vocabulary_version_id: vocabulary.id,
        composition_rule: {
          operator: 'any_of',
          components: [
            {
              evidence: 'practical',
              minimum_score: '62.5',
              maximum_score: '100',
            },
            { evidence: 'theory', satisfying_terms: ['met'] },
          ],
          award_term: 'certified',
          not_awarded_term: 'not_certified',
        },
      },
    );
    // When a certification decision is made
    const inputs = await selectedCertificationInputs(
      rules.prisma,
      rulesFx.ctx,
      rulesFx.TVET_PROGRAMME,
      rule.id,
    );
    const decision = evaluateCertification({
      ...inputs,
      evidence: { practical: { score: '70' }, theory: { term: 'unmet' } },
    });
    // Then the selected authority version's composition rule is used
    expect(decision).toMatchObject({
      outcome: 'awarded',
      result_term: 'certified',
      certification_rule_version_id: rule.id,
      regulator_authority_version_id: regulator.id,
    });
    // And no NITA default or illustrated threshold enters the decision
    expect(JSON.stringify(decision)).not.toMatch(/NITA|competent/i);
    await rulesFx.expectCode(
      selectedCertificationInputs(
        rules.prisma,
        rulesFx.ctx,
        rulesFx.TVET_PROGRAMME,
        undefined,
      ),
      'INSTITUTION.AUTHORITY.REQUIRED',
      422,
    );
  });

  it('BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules', async () => {
    const rules = rulesFx.buildRules();
    // Given a programme whose duration and grade scale differ from the example
    const version = await rules.curriculum.appendVersion(
      rulesFx.ctx,
      rulesFx.UNIVERSITY_PROGRAMME,
      {
        organization_id: rulesFx.SCHOOL,
        intent_id: rulesFx.intent(),
        base_version_no: 0,
        source_document_ref: 'reviewed-source/programme-handbook/2026',
        duration: { value: '18', unit: 'months' },
        credit: {
          system: 'Fixture credit system',
          total_required: '95.5',
          unit_label: 'units',
        },
        grading: {
          scale_name: 'Fixture four-band scale',
          bands: [
            { label: 'D', minimum: '0', maximum: '44.99', passing: false },
            { label: 'C', minimum: '45', maximum: '59.99', passing: true },
            { label: 'B', minimum: '60', maximum: '74.99', passing: true },
            { label: 'A', minimum: '75', maximum: '100', passing: true },
          ],
        },
        practical: { required: true, minimum_hours: 310 },
        attachment: { required: false },
      },
    );
    expect(version.duration).toEqual({ value: '18', unit: 'months' });
    // When curriculum rules are applied, Then the versioned rule governs
    const grade = gradeFromCurriculumRule(
      { id: version.id, rule: version as unknown as CurriculumRule },
      '46',
    );
    expect(grade).toMatchObject({
      label: 'C',
      passing: true,
      curriculum_rule_version_id: version.id,
      scale_name: 'Fixture four-band scale',
    });
    // And example values are never fallback defaults
    expect(() => gradeFromCurriculumRule(null, '46')).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'INSTITUTION.AUTHORITY.REQUIRED',
        }),
      }),
    );
    expect(() =>
      gradeFromCurriculumRule(
        { id: version.id, rule: version as unknown as CurriculumRule },
        '101',
      ),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'INSTITUTION.RULE.INVALID' }),
      }),
    );
  });

  it('BP-BLUEPRINT-0501-AC-001: A group-root admin without a leaf grant sees only authorized scopes', async () => {
    restore = overrideInstitutionAuthorityForTest(
      {
        [OPS.NETWORK_REPORT_READ]: ['org_admin'],
        [OPS.MERCHANT_BINDING_READ]: ['org_admin'],
        [OPS.COMMUNICATION_COMPOSE]: ['org_admin'],
      },
      ['sandbox.collect'],
    );
    const ADMIN = uuid('60000000', 901);
    const admin = {
      tenantId: auth.TENANT,
      userId: ADMIN,
      secondFactorVerified: true,
    };
    // Given a group-root administrator with no leaf grant
    const prisma = auth.createAuthorityPrisma();
    auth.grantRole(prisma, ADMIN, auth.GROUP_ROOT, 'org_admin');
    auth.grantRole(prisma, ADMIN, null, 'org_admin');
    prisma.merchant_bindings.rows.push(
      {
        id: 'ma',
        tenant_id: auth.TENANT,
        organization_id: auth.LEAF_A,
        merchant_owner_ref: 'owner-a',
        merchant_account_ref: 'acct-a',
      },
      {
        id: 'mb',
        tenant_id: auth.TENANT,
        organization_id: auth.LEAF_B,
        merchant_owner_ref: 'owner-b',
        merchant_account_ref: 'acct-b',
      },
    );
    const reports = new OrganizationNetworkReportsService(prisma);
    const merchants = new OrganizationMerchantBindingsService(prisma);
    const comms = new OrganizationCommunicationCompositionsService(prisma, {
      send: jest.fn(),
    } as never);
    // When directories, merchant accounts and reports are requested
    expect((await reports.report(admin, {})).data).toEqual([]);
    expect((await merchants.list(admin, {})).data).toEqual([]);
    const compose = {
      organization_id: auth.LEAF_A,
      intent_id: uuid('60000000', 902),
      purpose_id: 'p',
      channel: 'sms',
      content_version: 1,
      body: 'b',
    };
    expect((await auth.statusOf(comms.compose(admin, compose))).status).toBe(
      403,
    );
    // Then only explicitly authorized scopes and currencies are exposed
    auth.grantRole(prisma, ADMIN, auth.LEAF_A, 'org_admin');
    prisma.invoices.groupBy.mockResolvedValueOnce([
      {
        organization_id: auth.LEAF_A,
        currency: 'KES',
        status: 'paid',
        _count: { _all: 2 },
        _sum: {
          total_amount: new Prisma.Decimal('100.50'),
          amount_paid: new Prisma.Decimal('100.50'),
        },
      },
      {
        organization_id: auth.LEAF_A,
        currency: 'UGX',
        status: 'paid',
        _count: { _all: 1 },
        _sum: {
          total_amount: new Prisma.Decimal('2000'),
          amount_paid: new Prisma.Decimal('0'),
        },
      },
    ]);
    const report = await reports.report(admin, {});
    expect(report.data.map((r) => r.organization_id)).toEqual([auth.LEAF_A]);
    // Each currency is its own line; nothing is summed across currencies.
    expect(report.data[0].lines).toEqual([
      {
        currency: 'KES',
        status: 'paid',
        invoice_count: 2,
        total_amount: '100.50',
        amount_paid: '100.50',
      },
      {
        currency: 'UGX',
        status: 'paid',
        invoice_count: 1,
        total_amount: '2000.00',
        amount_paid: '0.00',
      },
    ]);
    expect(
      (await merchants.list(admin, {})).data.map((r) => r.organization_id),
    ).toEqual([auth.LEAF_A]);
  });

  it('BP-BLUEPRINT-0501-ASSIGNMENT-AC-001: Only the still-current staff assignment permits its operation', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.STAFF_ASSIGNMENT_CREATE]: ['principal'],
      [OPS.STAFF_ASSIGNMENT_REVOKE]: ['principal'],
      [OPS.COMMUNICATION_COMPOSE]: ['teacher'],
    });
    const LEAF_ADMIN = uuid('20000000', 901);
    const STAFF = uuid('20000000', 902);
    const admin = {
      tenantId: auth.TENANT,
      userId: LEAF_ADMIN,
      secondFactorVerified: true,
    };
    const staff = {
      tenantId: auth.TENANT,
      userId: STAFF,
      secondFactorVerified: true,
    };
    const prisma = auth.createAuthorityPrisma();
    auth.grantRole(prisma, LEAF_ADMIN, auth.LEAF_A, 'principal');
    auth.grantRole(prisma, LEAF_ADMIN, auth.LEAF_B, 'principal');
    prisma.staff.rows.push({
      id: 's1',
      tenant_id: auth.TENANT,
      organization_id: auth.GROUP_ROOT,
      user_id: STAFF,
    });
    const service = new OrganizationStaffAssignmentsService(prisma);
    const create = (organization_id: string, intent_id: string) => ({
      organization_id,
      intent_id,
      staff_user_id: STAFF,
      operation_id: OPS.COMMUNICATION_COMPOSE,
      effective_from: '2026-01-01T00:00:00Z',
    });
    // Given a staff member with leaf assignments to schools A and B
    const a = await service.create(
      admin,
      create(auth.LEAF_A, uuid('20000000', 911)),
    );
    await service.create(admin, create(auth.LEAF_B, uuid('20000000', 912)));
    // And the assignment to A is revoked
    await service.revoke(admin, a.id, {
      organization_id: auth.LEAF_A,
      intent_id: uuid('20000000', 913),
      reason: 'moved',
    });
    // When a request is raced in each school
    const at = new Date('2026-06-01T00:00:00Z');
    const check = (
      leaf: string,
      op: (typeof OPS)[keyof typeof OPS] = OPS.COMMUNICATION_COMPOSE,
    ) => auth.statusOf(assertCurrentAssignment(prisma, staff, leaf, op, at));
    // Then only the still-current assignment permits its exact operation
    expect(await check(auth.LEAF_A)).toEqual({
      status: 403,
      code: 'INSTITUTION_AUTHORITY.ASSIGNMENT.NOT_CURRENT',
    });
    expect((await check(auth.LEAF_B)).status).toBe(200);
    expect((await check(auth.LEAF_B, OPS.COMMUNICATION_DISPATCH)).status).toBe(
      403,
    );
    // And neither assignment grants access to a third leaf
    expect((await check(auth.LEAF_C)).status).toBe(403);
  });

  it('BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001: The server derives the audience and rechecks authority before dispatch', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.COMMUNICATION_COMPOSE]: ['teacher'],
      [OPS.COMMUNICATION_DISPATCH]: ['admin'],
    });
    const AUTHOR = uuid('30000000', 901);
    const DISPATCHER = uuid('30000000', 902);
    const R1 = uuid('30000000', 931);
    const R2 = uuid('30000000', 932);
    const R3 = uuid('30000000', 933);
    const R_C = uuid('30000000', 934);
    const author = {
      tenantId: auth.TENANT,
      userId: AUTHOR,
      secondFactorVerified: true,
    };
    const dispatcher = {
      tenantId: auth.TENANT,
      userId: DISPATCHER,
      secondFactorVerified: true,
    };
    const prisma = auth.createAuthorityPrisma();
    const sandbox = {
      send: jest.fn((id: string) => ({ receiptRef: `sandbox:${id}` })),
    };
    const service = new OrganizationCommunicationCompositionsService(
      prisma,
      sandbox as never,
    );
    // Given an author composing permitted content for two independently authorized leaves
    for (const leaf of [auth.LEAF_A, auth.LEAF_B]) {
      auth.grantRole(prisma, AUTHOR, leaf, 'teacher');
      auth.assignment(prisma, {
        organization_id: leaf,
        staff_user_id: AUTHOR,
        operation_id: OPS.COMMUNICATION_COMPOSE,
        effective_from: new Date('2026-01-01'),
      });
    }
    auth.grantRole(prisma, DISPATCHER, auth.LEAF_A, 'admin');
    auth.assignment(prisma, {
      organization_id: auth.LEAF_A,
      staff_user_id: DISPATCHER,
      operation_id: OPS.COMMUNICATION_DISPATCH,
      effective_from: new Date('2026-01-01'),
    });
    const consent = (
      id: string,
      organization_id: string,
      recipient: string,
      granted = true,
    ) =>
      prisma.institution_message_consents.rows.push({
        id,
        tenant_id: auth.TENANT,
        organization_id,
        subject_id: `${id}-subject`,
        purpose_id: 'term-news',
        channel: 'sms',
        consent_granted: granted,
        purpose_enabled: true,
        channel_enabled: true,
        current_recipient_id: recipient,
        updated_at: new Date('2026-01-01'),
      });
    consent('c1', auth.LEAF_A, R1);
    consent('c3', auth.LEAF_A, R3);
    consent('c2', auth.LEAF_B, R2);
    consent('c9', auth.LEAF_C, R_C);
    const body = (
      organization_id: string,
      intent_id: string,
      extra: Record<string, unknown> = {},
    ) => ({
      organization_id,
      intent_id,
      purpose_id: 'term-news',
      channel: 'sms',
      content_version: 1,
      body: 'School reopens on Monday',
      ...extra,
    });
    // And one relationship is removed before queueing
    prisma.institution_message_consents.rows.find(
      (c: { id: string }) => c.id === 'c3',
    ).consent_granted = false;
    // And client recipient ids are substituted
    expect(
      await auth.statusOf(
        service.compose(
          author,
          body(auth.LEAF_A, uuid('30000000', 941), {
            recipient_ids: [R_C],
          }) as never,
        ),
      ),
    ).toEqual({ status: 400, code: 'COMMUNICATION.RECIPIENTS.NOT_ACCEPTED' });
    // When the server-derived audience is inspected
    const inA = await service.compose(
      author,
      body(auth.LEAF_A, uuid('30000000', 942)),
    );
    const inB = await service.compose(
      author,
      body(auth.LEAF_B, uuid('30000000', 943)),
    );
    expect(inA.audience_count).toBe(1);
    expect(inB.audience_count).toBe(1);
    // Then excluded recipients cannot enter the dispatch set
    const derived = prisma.communication_audience_snapshots.rows
      .map((r: { recipient_id: string }) => r.recipient_id)
      .sort();
    expect(derived).toEqual([R1, R2].sort());
    expect(derived).not.toContain(R3);
    expect(derived).not.toContain(R_C);
    expect(sandbox.send).not.toHaveBeenCalled();
    // And authority changes later: the author's assignment in A is revoked
    const authorA = prisma.staff_leaf_assignments.rows.find(
      (r: { staff_user_id: string; organization_id: string }) =>
        r.staff_user_id === AUTHOR && r.organization_id === auth.LEAF_A,
    );
    authorA.revoked_at = new Date();
    // And the later authority change is rechecked before provider effect
    const res = await auth.statusOf(
      service.dispatch(dispatcher, inA.id, {
        organization_id: auth.LEAF_A,
        intent_id: uuid('30000000', 944),
        limit: 100,
      }),
    );
    expect(res.status).toBe(403);
    expect(sandbox.send).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: A withdrawn consent or changed recipient denies a queued thank-you', async () => {
    const model = im.buildInstitutionModel();
    const consentOn = {
      organization_id: im.SCHOOL,
      subject_id: im.SUBJECT,
      purpose_id: 'thank-you',
      channel: 'sms',
      consent_granted: true,
      purpose_enabled: true,
      channel_enabled: true,
      current_recipient_id: im.RECIPIENT,
    };
    const queue = (intent: string, over: Record<string, unknown> = {}) => ({
      organization_id: im.SCHOOL,
      intent_id: intent,
      subject_id: im.SUBJECT,
      recipient_id: im.RECIPIENT,
      purpose_id: 'thank-you',
      channel: 'sms',
      body_fields: [] as string[],
      necessity_approved: false,
      delivery_mode: 'provider' as const,
      claims_provider_confirmation: false,
      ...over,
    });
    // Given a thank-you queued under an enabled consented purpose and channel
    await model.consent.setConsent(im.schoolCtx, consentOn);
    const first = await model.messaging.queue(
      im.schoolCtx,
      queue(uuid('86000000', 1)) as never,
    );
    const second = await model.messaging.queue(
      im.schoolCtx,
      queue(uuid('86000000', 2)) as never,
    );
    // When consent is withdrawn before effect, Then stale dispatch is denied
    await model.consent.setConsent(im.schoolCtx, {
      ...consentOn,
      consent_granted: false,
    });
    await expect(
      model.messaging.dispatch(im.schoolCtx, first.id),
    ).rejects.toMatchObject({
      response: {
        code: 'INSTITUTION_MODEL.THANK_YOU.DISPATCH_DENIED',
        refusal: 'consent_withdrawn',
      },
    });
    // When the recipient is changed before effect, Then stale dispatch is denied
    await model.consent.setConsent(im.schoolCtx, {
      ...consentOn,
      current_recipient_id: im.OTHER_RECIPIENT,
    });
    await expect(
      model.messaging.dispatch(im.schoolCtx, second.id),
    ).rejects.toMatchObject({
      response: { refusal: 'recipient_changed' },
    });
    // And the amount is not placed in the message absent approved necessity
    await model.consent.setConsent(im.schoolCtx, consentOn);
    const amount = await model.messaging.queue(
      im.schoolCtx,
      queue(uuid('86000000', 3), { body_fields: ['amount'] }) as never,
    );
    await expect(
      model.messaging.dispatch(im.schoolCtx, amount.id),
    ).rejects.toMatchObject({
      response: { refusal: 'disclosure_not_approved' },
    });
    // And a manual receipt never impersonates provider confirmation
    const manual = await model.messaging.queue(
      im.schoolCtx,
      queue(uuid('86000000', 4), {
        delivery_mode: 'manual_receipt',
        claims_provider_confirmation: true,
      }) as never,
    );
    await expect(
      model.messaging.dispatch(im.schoolCtx, manual.id),
    ).rejects.toMatchObject({
      response: { refusal: 'manual_receipt_not_provider_confirmation' },
    });
    expect(
      model
        .rowsOf('institution_thank_you_messages')
        .filter((m) => m.status === 'sent_sandbox'),
    ).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001: Only the reviewed merchant binding becomes effective', async () => {
    const { prisma, service, restoreGrants } = merchantSetup();
    restore = restoreGrants;
    // Given one verified leaf merchant configured under its approved fixture
    const reviewed = await service.propose(maker, propose());
    await service.approve(
      approver,
      reviewed.id,
      approval(reviewed.binding_digest),
    );
    const original = await assertPaymentInitiationBinding(
      prisma,
      initiation(reviewed.id),
    );
    // When the account or environment is substituted
    const substitute = await service.propose(
      maker,
      propose('acct-99998888', 'production'),
    );
    expect(
      await auth.statusOf(
        service.approve(
          approver,
          substitute.id,
          approval(reviewed.binding_digest),
        ),
      ),
    ).toEqual({
      status: 409,
      code: 'MERCHANT.BINDING.SUBSTITUTED',
    });
    // When revocation is raced before activation
    const raced = await service.propose(maker, propose('acct-55556666'));
    await service.revoke(approver, raced.id, {
      organization_id: auth.LEAF_A,
      intent_id: next(),
      reason: 'wrong account',
    });
    expect(
      (
        await auth.statusOf(
          service.approve(approver, raced.id, approval(raced.binding_digest)),
        )
      ).status,
    ).toBe(409);
    // Then only the reviewed binding becomes effective
    const active = prisma.merchant_bindings.rows.filter(
      (r: { state: string }) => r.state === 'active',
    );
    expect(active.map((r: { id: string }) => r.id)).toEqual([reviewed.id]);
    // And unresolved effects keep the prior exact merchant identity
    const replacement = await service.propose(maker, propose('acct-33334444'));
    await service.approve(
      approver,
      replacement.id,
      approval(replacement.binding_digest),
    );
    expect(
      (
        await auth.statusOf(
          assertPaymentInitiationBinding(prisma, initiation(reviewed.id)),
        )
      ).status,
    ).toBe(403);
    const kept = reconciliationMerchantIdentity(original);
    expect(kept).toEqual(original);
    expect(kept.merchant_account_ref).toBe('acct-11112222');
    // And no provider or banking ownership facts are assumed
    const unverified = await service.propose(maker, propose('acct-77778888'));
    expect(
      await auth.statusOf(
        service.approve(
          approver,
          unverified.id,
          approval(unverified.binding_digest, { owner_verified: false }),
        ),
      ),
    ).toEqual({ status: 422, code: 'MERCHANT.OWNER.UNVERIFIED' });
  });

  it('BP-BLUEPRINT-0501-FRESH013-AC-002: Payment initiation is bound to the exact verified merchant', async () => {
    const { prisma, service, restoreGrants } = merchantSetup();
    restore = restoreGrants;
    // Given an admitted configuration binding a verified merchant owner, account, environment and school
    const proposed = await service.propose(maker, propose());
    await service.approve(
      approver,
      proposed.id,
      approval(proposed.binding_digest),
    );
    const identity = await assertPaymentInitiationBinding(
      prisma,
      initiation(proposed.id),
    );
    expect(identity).toMatchObject({
      binding_id: proposed.id,
      organization_id: auth.LEAF_A,
      merchant_account_ref: 'acct-11112222',
    });
    // When the group label, another leaf or account is substituted, Then initiation is denied
    for (const substituted of [
      { organizationId: auth.GROUP_ROOT },
      { organizationId: auth.LEAF_B },
      { merchantAccountRef: 'acct-99998888' },
      { environment: 'production' },
    ]) {
      expect(
        await auth.statusOf(
          assertPaymentInitiationBinding(
            prisma,
            initiation(proposed.id, substituted),
          ),
        ),
      ).toEqual({
        status: 403,
        code: 'MERCHANT.BINDING.INITIATION_DENIED',
      });
    }
    // When a revoked binding is substituted, Then initiation is denied
    await service.revoke(approver, proposed.id, {
      organization_id: auth.LEAF_A,
      intent_id: next(),
      reason: 'closed account',
    });
    expect(
      (
        await auth.statusOf(
          assertPaymentInitiationBinding(prisma, initiation(proposed.id)),
        )
      ).status,
    ).toBe(403);
    // And existing indeterminate effects keep their original merchant identity
    expect(reconciliationMerchantIdentity(identity)).toEqual(identity);
    // And a staff assignment or network label cannot authorize the merchant binding
    const STAFF = uuid('50000000', 903);
    auth.assignment(prisma, {
      organization_id: auth.LEAF_A,
      staff_user_id: STAFF,
      operation_id: OPS.COMMUNICATION_COMPOSE,
      effective_from: new Date('2026-01-01'),
    });
    auth.grantRole(prisma, STAFF, auth.GROUP_ROOT, 'bursar');
    expect(
      (
        await auth.statusOf(
          service.propose(
            {
              tenantId: auth.TENANT,
              userId: STAFF,
              secondFactorVerified: true,
            },
            propose(),
          ),
        )
      ).status,
    ).toBe(403);
  });

  it('BP-BLUEPRINT-0502-AC-001: Correct tenant but another school or resource is denied', async () => {
    // Given a tertiary record in school B and a caller authorized only for school A
    const caller = tert.tertiaryContext([tert.SCHOOL_A]);
    const prisma = prismaWithFacultyInSchoolB();
    const faculty = new UniversityFacultyService(
      prisma as unknown as PrismaService,
    );
    // When the record is queried or mutated, Then the service-role path denies
    await expect(
      faculty.getFacultyById(caller, tert.FACULTY),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      faculty.updateFaculty(caller, tert.FACULTY, { faculty_name: 'Renamed' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      faculty.deleteFaculty(caller, tert.FACULTY),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.faculties.update).not.toHaveBeenCalled();
    const versions = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      tert.allowAllGrants(),
    );
    await expect(
      versions.createDraft(caller, tert.FACULTY, {
        intent_id: tert.intent(1),
        faculty_name: 'Science',
        faculty_code: 'SCI',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.faculty_versions.create).not.toHaveBeenCalled();
    // And every applicable scope is explicitly predicated
    const deptPrisma = tert.tertiaryPrisma();
    const departments = new UniversityDepartmentsService(
      deptPrisma as unknown as PrismaService,
    );
    await expect(
      departments.getDepartmentById(caller, 'dept-b'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deptPrisma.academic_departments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'dept-b',
          tenant_id: tert.TENANT,
          faculties: {
            tenant_id: tert.TENANT,
            organization_id: { in: [tert.SCHOOL_A] },
          },
        },
      }),
    );
  });

  it('BP-TERTIARY-FACULTY-VERSION-AC-001: Faculty drafts are idempotent, versioned and grant nothing', async () => {
    const { prisma, rows } = facultyTable();
    const service = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      tert.allowAllGrants(),
    );
    const editor = tert.tertiaryContext([tert.SCHOOL_A]);
    // When a faculty draft is created and retried after response loss
    const dto = {
      intent_id: tert.intent(1),
      faculty_name: 'Science',
      faculty_code: 'SCI',
    };
    const first = await service.createDraft(editor, tert.FACULTY, dto);
    expect(await service.createDraft(editor, tert.FACULTY, dto)).toEqual(first);
    // Then one draft with stable identity and version is retained
    expect(rows).toHaveLength(1);
    expect(first).toMatchObject({ stable_id: tert.FACULTY, version_no: 1 });
    // And invalid attempts refuse or return an explicit version conflict
    await expect(
      service.createDraft(
        tert.tertiaryContext([tert.GROUP_ROOT]),
        tert.FACULTY,
        { ...dto, intent_id: tert.intent(2) },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.faculties.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createDraft(tert.tertiaryContext([tert.SCHOOL_B]), tert.FACULTY, {
        ...dto,
        intent_id: tert.intent(3),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await tert.expectCode(
      service.createDraft(editor, tert.FACULTY, {
        ...dto,
        intent_id: tert.intent(4),
        faculty_name: 'Stale',
      }),
      'TERTIARY.VERSION.CONFLICT',
    );
    // When the faculty is renamed (superseding the head)
    const renamed = await service.createDraft(editor, tert.FACULTY, {
      intent_id: tert.intent(5),
      base_version_id: first.id,
      faculty_name: 'Natural Sciences',
      faculty_code: 'SCI',
    });
    expect(renamed).toMatchObject({ stable_id: tert.FACULTY, version_no: 2 });
    await tert.expectCode(
      service.createDraft(editor, tert.FACULTY, {
        intent_id: tert.intent(6),
        base_version_id: first.id,
        faculty_name: 'Physical Sciences',
        faculty_code: 'SCI',
      }),
      'TERTIARY.VERSION.CONFLICT',
    );
    expect(rows.map((r) => r.version_no)).toEqual([1, 2]);
    // And no published reference is rewritten, the dean gets no access, and publication is separate
    expect(rows.every((r) => r.publication_state === 'draft')).toBe(true);
    expect(prisma.faculties.update).not.toHaveBeenCalled();
    expect(prisma.faculty_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma).not.toHaveProperty('user_roles');
  });

  it('BP-TERTIARY-DEPARTMENT-VERSION-AC-001: Department versions follow the structure model and preserve references', async () => {
    const editor = tert.tertiaryContext([tert.SCHOOL_A]);
    const created = {
      id: tert.intent(8500),
      created_at: new Date(),
      publication_state: 'draft',
      published_at: null,
    };
    const build = (
      model: 'flat' | 'parented',
      allowDepartmentNesting: boolean,
    ) => {
      const prisma = tert.tertiaryPrisma();
      prisma.academic_departments.findFirst.mockResolvedValue({
        id: tert.DEPARTMENT,
        faculties: { organization_id: tert.SCHOOL_A },
      });
      prisma.department_versions.create.mockImplementation(({ data }) =>
        Promise.resolve({ ...created, ...data }),
      );
      const rules = {
        currentRule: jest.fn().mockResolvedValue({
          model,
          allowDepartmentNesting,
          ruleRef: `rule-${model}`,
        }),
      };
      return {
        prisma,
        service: new UniversityDepartmentVersionsService(
          prisma as unknown as PrismaService,
          tert.allowAllGrants(),
          rules,
        ),
      };
    };
    const dto = {
      intent_id: tert.intent(6),
      department_name: 'Computing',
      department_code: 'CS',
    };
    // Given a flat model: a department is created without a faculty
    const flat = build('flat', false);
    const draft = await flat.service.createDraft(editor, tert.DEPARTMENT, dto);
    expect(draft).toMatchObject({
      structure_model: 'flat',
      faculty_version_id: null,
      authority_effect: 'none',
    });
    // And retry returns one draft
    flat.prisma.department_versions.findFirst.mockResolvedValueOnce({
      ...created,
      ...flat.prisma.department_versions.create.mock.calls[0][0].data,
    });
    await expect(
      flat.service.createDraft(editor, tert.DEPARTMENT, dto),
    ).resolves.toMatchObject({ id: tert.intent(8500) });
    // And disallowed nesting refuses before commit
    await expect(
      flat.service.createDraft(editor, tert.DEPARTMENT, {
        ...dto,
        intent_id: tert.intent(7),
        parent_department_version_id: tert.intent(8600),
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'nesting_not_allowed' },
      }),
    });
    expect(flat.prisma.department_versions.create).toHaveBeenCalledTimes(1);
    // Given a parented model: it accepts only its exact same-leaf faculty version
    const parented = build('parented', true);
    await expect(
      parented.service.createDraft(editor, tert.DEPARTMENT, {
        ...dto,
        intent_id: tert.intent(8),
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'faculty_required' },
      }),
    });
    await expect(
      parented.service.createDraft(editor, tert.DEPARTMENT, {
        ...dto,
        intent_id: tert.intent(9),
        faculty_version_id: tert.intent(8700),
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'cross_school_parent' },
      }),
    });
    expect(parented.prisma.department_versions.create).not.toHaveBeenCalled();
    // And historical references are preserved: no prior version or legacy row is rewritten
    for (const p of [flat.prisma, parented.prisma]) {
      expect(p.department_versions.update).not.toHaveBeenCalled();
      expect(p.department_versions.updateMany).not.toHaveBeenCalled();
      expect(p.academic_departments.update).not.toHaveBeenCalled();
    }
  });

  it('BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked', async () => {
    const ctx = tert.tertiaryContext([tert.SCHOOL_A]);
    // Given an eligible staff member with a valid assignment and an exact published unit
    const ok = appointmentFixture();
    const appointment = await ok.service.record(ctx, appointmentDto());
    // Then one versioned fact exists that permits no protected operation
    expect(appointment).toMatchObject({
      version_no: 1,
      office_code: 'DEAN',
      authority_effect: 'none',
    });
    expect(ok.prisma.academic_office_appointments.create).toHaveBeenCalledTimes(
      1,
    );
    expect(ok.prisma).not.toHaveProperty('user_roles');
    // And concurrent replacement of a no-longer-current appointment is an explicit conflict
    const stale = appointmentFixture();
    await tert.expectCode(
      stale.service.record(
        ctx,
        appointmentDto({
          intent_id: tert.intent(5),
          supersedes_appointment_id: tert.intent(9),
        }),
      ),
      'TERTIARY.VERSION.CONFLICT',
    );
    // And expired assignment or missing qualification refuses
    await tert.expectCode(
      appointmentFixture({ assignment: false }).service.record(
        ctx,
        appointmentDto({ intent_id: tert.intent(6) }),
      ),
      'TERTIARY.OFFICE.ASSIGNMENT_INVALID',
    );
    await tert.expectCode(
      appointmentFixture({ qualified: false }).service.record(
        ctx,
        appointmentDto({ intent_id: tert.intent(7) }),
      ),
      'TERTIARY.OFFICE.QUALIFICATION_MISSING',
    );
    // And a wrong unit refuses
    const wrongUnit = appointmentFixture();
    wrongUnit.prisma.faculty_versions.findFirst
      .mockReset()
      .mockResolvedValue(null);
    await expect(
      wrongUnit.service.record(
        ctx,
        appointmentDto({ intent_id: tert.intent(8) }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    // And office-dependent actions deny after the office ends while history remains
    const prisma = tert.tertiaryPrisma();
    const reader = {
      currentAssignment: jest.fn().mockResolvedValue({
        id: tert.intent(3),
        effectiveFrom: new Date(0),
        effectiveTo: null,
      }),
    };
    const request = {
      tenantId: tert.TENANT,
      organizationId: tert.SCHOOL_A,
      staffId: tert.STAFF,
      officeCode: 'DEAN' as const,
      unitStableId: tert.FACULTY,
    };
    prisma.academic_office_appointments.findFirst
      .mockResolvedValueOnce({
        id: tert.intent(2),
        staff_assignment_id: tert.intent(3),
      })
      .mockResolvedValueOnce(null);
    await expect(
      assertCurrentOffice(prisma as never, reader, request),
    ).resolves.toBe(tert.intent(2));
    prisma.academic_office_appointments.findFirst.mockResolvedValueOnce(null);
    await tert.expectCode(
      assertCurrentOffice(prisma as never, reader, request),
      'TERTIARY.OFFICE.NOT_HELD',
    );
    expect(
      prisma.academic_office_appointments.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001: Registration preparation never claims submission, eligibility or a licence', async () => {
    const ctx = tert.tertiaryContext([tert.SCHOOL_A]);
    const checklist = {
      checklistVersionRef: 'chk-v1',
      items: [
        {
          itemKey: 'degree',
          label: 'Degree',
          evidenceKind: 'qualification' as const,
          requiresVerified: true,
        },
      ],
    };
    const authority = (
      preparer: unknown = { kind: 'learner', delegationRef: null },
      list: unknown = checklist,
    ) => ({
      checklist: jest.fn().mockResolvedValue(list),
      preparerKind: jest.fn().mockResolvedValue(preparer),
      verify: jest.fn().mockResolvedValue({
        state: 'verified',
        sourceRef: 's',
        verifiedAt: new Date(),
        expiresAt: null,
      }),
    });
    const caseDto = {
      organization_id: tert.SCHOOL_A,
      intent_id: tert.intent(10),
      learner_student_id: tert.LEARNER,
      regulator_ref: 'reg',
      jurisdiction_code: 'GH',
      route_ref: 'route',
    };
    const setup = (auth0 = authority()) => {
      const prisma = tert.tertiaryPrisma();
      prisma.students.findFirst.mockResolvedValue({ id: tert.LEARNER });
      prisma.registration_preparation_cases.create.mockImplementation(
        ({ data }) =>
          Promise.resolve({
            id: tert.intent(11),
            state: 'open',
            stale_reason: null,
            stale_at: null,
            created_at: new Date(),
            ...data,
          }),
      );
      const service = new UniversityProfessionalRegistrationService(
        prisma as unknown as PrismaService,
        tert.allowAllGrants(),
        auth0,
      );
      return { prisma, service, auth0 };
    };
    // Given an approved route with an exact checklist and an authorized learner
    const { prisma, service } = setup();
    const view = await service.createCase(ctx, caseDto);
    // Then a permitted case yields only a labelled preparation result naming the checklist
    expect(view).toMatchObject({
      checklist_version_ref: 'chk-v1',
      label: PREPARATION_ONLY_LABEL,
      version_no: 1,
    });
    expect(JSON.stringify(view)).not.toMatch(/registered|licensed|eligible/i);
    // And retry returns the same case
    const stored = {
      ...prisma.registration_preparation_cases.create.mock.calls[0][0].data,
      id: tert.intent(11),
      state: 'open',
      stale_reason: null,
    };
    prisma.registration_preparation_cases.findFirst.mockResolvedValueOnce(
      stored,
    );
    await expect(service.createCase(ctx, caseDto)).resolves.toEqual(view);
    // And a superseded (stale) base is an explicit version conflict
    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        ...stored,
        state: 'stale',
        stale_reason: 'superseded',
      });
    await tert.expectCode(
      service.createCase(ctx, {
        ...caseDto,
        intent_id: tert.intent(12),
        supersedes_case_id: tert.intent(11),
      }),
      'TERTIARY.VERSION.CONFLICT',
    );
    // And another learner's case (no preparer relationship) is refused
    const foreign = setup(authority(null));
    await expect(
      foreign.service.createCase(ctx, caseDto),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      foreign.prisma.registration_preparation_cases.create,
    ).not.toHaveBeenCalled();
    // And a wrong regulator, jurisdiction or route has no checklist and refuses
    const wrong = setup(authority(undefined, null));
    await tert.expectCode(
      wrong.service.createCase(ctx, {
        ...caseDto,
        regulator_ref: 'other-regulator',
      }),
      'TERTIARY.REGISTRATION.CHECKLIST_MISSING',
    );
    expect(
      wrong.prisma.registration_preparation_cases.create,
    ).not.toHaveBeenCalled();
    // And an uploaded certificate or elapsed dates cannot satisfy a verified item
    const verifier = authority();
    const scope = {
      tenantId: tert.TENANT,
      organizationId: tert.SCHOOL_A,
      actorId: tert.ACTOR,
      operation: 'registration_preparation.write' as const,
    };
    for (const source of ['uploaded_certificate', 'elapsed_dates']) {
      const verdict = await deriveVerification(
        verifier,
        scope as never,
        tert.LEARNER,
        source,
        'ref-1',
        new Date(),
      );
      expect(verdict.state).toBe('unverified');
    }
    expect(verifier.verify).not.toHaveBeenCalled();
  });
});
