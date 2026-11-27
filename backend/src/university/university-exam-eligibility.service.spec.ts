import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityExamEligibilityService } from './university-exam-eligibility.service';
import { UniversityExamEligibilityPolicyService } from './university-exam-eligibility-policy.service';
import {
  AppealExamRestrictionDto,
  RecordEligibilityPolicyDto,
  RecordExamRestrictionDto,
} from './dto/university-exam-eligibility.dto';
import { universityTestContext } from './university-test-context.spec-helper';

const REG_ID = '11111111-1111-4111-8111-111111111111';
const RESTRICTION_ID = '44444444-4444-4444-8444-444444444444';
const POLICY_INTENT = '88888888-8888-4888-8888-888888888888';
const RESTRICTION_INTENT = '55555555-5555-4555-8555-555555555555';
const APPEAL_INTENT = '66666666-6666-4666-8666-666666666666';
const OTHER_INTENT = '77777777-7777-4777-8777-777777777777';

function policyBody(overrides: Record<string, unknown> = {}) {
  return plainToInstance(RecordEligibilityPolicyDto, {
    expected_version: 0,
    rule_refs: ['attendance_decision', 'prerequisite_decision'],
    notice_text: '  Eligibility is decided from approved decisions only  ',
    intent_id: POLICY_INTENT,
    ...overrides,
  });
}

function restrictionBody(overrides: Record<string, unknown> = {}) {
  return plainToInstance(RecordExamRestrictionDto, {
    scope: 'exam_sitting_only',
    notice_text: 'Restricted from this sitting pending the approved review',
    approval_ref: 'SRV-APPROVAL-0001',
    intent_id: RESTRICTION_INTENT,
    ...overrides,
  });
}

describe('UniversityExamEligibility (FR-014)', () => {
  let policies: UniversityExamEligibilityPolicyService;
  let service: UniversityExamEligibilityService;
  let prisma: any;
  let tx: any;
  const context = universityTestContext('t1', 'u1');

  beforeEach(async () => {
    tx = {
      university_exam_eligibility_policy_versions: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      university_exam_restrictions: { create: jest.fn() },
    };
    prisma = {
      university_exam_eligibility_policy_versions: {
        findFirst: jest.fn(),
      },
      university_exam_registrations: { findFirst: jest.fn() },
      university_exam_restrictions: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamEligibilityPolicyService,
        UniversityExamEligibilityService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    policies = module.get(UniversityExamEligibilityPolicyService);
    service = module.get(UniversityExamEligibilityService);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-014 refuses a numeric attendance threshold or debt bar by validation', async () => {
    const dto = plainToInstance(RecordEligibilityPolicyDto, {
      expected_version: 0,
      rule_refs: ['attendance_threshold_75'],
      notice_text: 'Threshold policy',
      intent_id: POLICY_INTENT,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('FR-014 records policy version 1 and refuses a stale expected_version', async () => {
    prisma.university_exam_eligibility_policy_versions.findFirst.mockResolvedValue(
      null,
    );
    tx.university_exam_eligibility_policy_versions.findFirst.mockResolvedValue(
      null,
    );
    tx.university_exam_eligibility_policy_versions.create.mockResolvedValue({
      policy_version: 1,
    });

    await policies.recordPolicy(context, policyBody());
    expect(
      tx.university_exam_eligibility_policy_versions.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        policy_version: 1,
        rule_refs: ['attendance_decision', 'prerequisite_decision'],
        notice_text: 'Eligibility is decided from approved decisions only',
        intent_id: POLICY_INTENT,
      }),
    });

    jest.clearAllMocks();
    tx.university_exam_eligibility_policy_versions.findFirst.mockResolvedValue({
      policy_version: 2,
    });
    await expect(
      policies.recordPolicy(context, policyBody({ expected_version: 0 })),
    ).rejects.toThrow(ConflictException);
    expect(
      tx.university_exam_eligibility_policy_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-014 refuses a restriction when no eligibility policy is configured', async () => {
    prisma.university_exam_restrictions.findFirst.mockResolvedValue(null);
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG_ID,
    });
    tx.university_exam_eligibility_policy_versions.findFirst.mockResolvedValue(
      null,
    );

    await expect(
      service.recordRestriction(context, REG_ID, restrictionBody()),
    ).rejects.toThrow(/POLICY_MISSING/);
    expect(tx.university_exam_restrictions.create).not.toHaveBeenCalled();
  });

  it('FR-014 binds a least-impact restriction to the latest policy version with notice', async () => {
    prisma.university_exam_restrictions.findFirst.mockResolvedValue(null);
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG_ID,
    });
    tx.university_exam_eligibility_policy_versions.findFirst.mockResolvedValue({
      policy_version: 3,
    });
    tx.university_exam_restrictions.create.mockResolvedValue({
      id: RESTRICTION_ID,
    });

    await service.recordRestriction(context, REG_ID, restrictionBody());

    expect(prisma.university_exam_registrations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: REG_ID, tenant_id: 't1' } }),
    );
    expect(tx.university_exam_restrictions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        registration_id: REG_ID,
        policy_version: 3,
        restriction_scope: 'exam_sitting_only',
        restriction_status: 'in_effect',
        approval_ref: 'SRV-APPROVAL-0001',
        recorded_by: 'u1',
        intent_id: RESTRICTION_INTENT,
      }),
    });
  });

  it('FR-014 refuses any restriction scope wider than the exam sitting', async () => {
    const dto = plainToInstance(RecordExamRestrictionDto, {
      scope: 'whole_programme',
      notice_text: 'Broad restriction',
      approval_ref: 'SRV-APPROVAL-0002',
      intent_id: RESTRICTION_INTENT,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('FR-014 refuses a restriction for a registration outside the tenant', async () => {
    prisma.university_exam_restrictions.findFirst.mockResolvedValue(null);
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);

    await expect(
      service.recordRestriction(context, REG_ID, restrictionBody()),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.university_exam_registrations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: REG_ID, tenant_id: 't1' } }),
    );
    expect(tx.university_exam_restrictions.create).not.toHaveBeenCalled();
  });

  it('FR-014 appeal moves an in-effect restriction under appeal; a second appeal is refused', async () => {
    const inEffect = {
      id: RESTRICTION_ID,
      restriction_status: 'in_effect',
      appeal_intent_id: null,
    };
    prisma.university_exam_restrictions.findFirst
      .mockResolvedValueOnce(inEffect)
      .mockResolvedValueOnce({
        ...inEffect,
        restriction_status: 'under_appeal',
        appeal_intent_id: APPEAL_INTENT,
      });
    prisma.university_exam_restrictions.updateMany.mockResolvedValue({
      count: 1,
    });

    const appealed = await service.appealRestriction(
      context,
      RESTRICTION_ID,
      plainToInstance(AppealExamRestrictionDto, {
        appeal_reason: 'Notice was received after the sitting window opened',
        intent_id: APPEAL_INTENT,
      }),
    );
    expect(appealed.restriction_status).toBe('under_appeal');
    expect(prisma.university_exam_restrictions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: RESTRICTION_ID,
          tenant_id: 't1',
          restriction_status: 'in_effect',
        },
      }),
    );

    prisma.university_exam_restrictions.findFirst.mockResolvedValue({
      ...inEffect,
      restriction_status: 'under_appeal',
      appeal_intent_id: APPEAL_INTENT,
    });
    await expect(
      service.appealRestriction(
        context,
        RESTRICTION_ID,
        plainToInstance(AppealExamRestrictionDto, {
          appeal_reason: 'A second, different appeal',
          intent_id: OTHER_INTENT,
        }),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('FR-014 evaluation is eligible without restrictions and restricted under appeal with notice', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG_ID,
    });
    prisma.university_exam_eligibility_policy_versions.findFirst.mockResolvedValue(
      { policy_version: 2, rule_refs: ['attempt_decision'] },
    );
    prisma.university_exam_restrictions.findMany.mockResolvedValueOnce([]);

    await expect(service.evaluate(context, REG_ID)).resolves.toEqual({
      eligibility: 'eligible',
      policy_version: 2,
      referenced_decisions: ['attempt_decision'],
      restrictions: [],
    });

    prisma.university_exam_restrictions.findMany.mockResolvedValueOnce([
      {
        id: RESTRICTION_ID,
        restriction_scope: 'exam_sitting_only',
        restriction_status: 'under_appeal',
        notice_text: 'Restricted from this sitting pending review',
      },
    ]);
    const outcome = await service.evaluate(context, REG_ID);
    expect(outcome.eligibility).toBe('restricted');
    expect(outcome.restrictions).toEqual([
      expect.objectContaining({
        restriction_scope: 'exam_sitting_only',
        restriction_status: 'under_appeal',
      }),
    ]);
  });

  it('FR-014 evaluation refuses when no policy version exists', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG_ID,
    });
    prisma.university_exam_eligibility_policy_versions.findFirst.mockResolvedValue(
      null,
    );
    await expect(service.evaluate(context, REG_ID)).rejects.toThrow(
      /POLICY_MISSING/,
    );
  });
});
