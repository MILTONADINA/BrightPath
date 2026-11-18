import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityExamEligibilityPolicyService } from './university-exam-eligibility-policy.service';
import { UniversityExamReportPolicyService } from './university-exam-report-policy.service';

/**
 * Versioned tenant-wide exam policies (eligibility FR rules, report suppression):
 * optimistic version check, intent replay, and the concurrent-writer race.
 */
const INTENT = '11111111-1111-4111-8111-111111111111';
const TENANT_WIDE = universityTestContext('t1', 'u1');
const SCHOOL_ONLY = universityTestContext('t1', 'u1', 'dean', 'org-1');
const P2002 = Object.assign(new Error('dup'), { code: 'P2002' });

function harness(table: string) {
  const model = { findFirst: jest.fn(), create: jest.fn() };
  const prisma = {
    [table]: model,
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn({ [table]: model }),
    ),
  };
  return { model, prisma: prisma as unknown as PrismaService, raw: prisma };
}

describe('eligibility policy versions', () => {
  const dto = {
    intent_id: INTENT,
    expected_version: 2,
    rule_refs: ['attendance', 'fees'],
    notice_text: '  Notice  ',
  };
  let h: ReturnType<typeof harness>;
  let service: UniversityExamEligibilityPolicyService;
  beforeEach(() => {
    h = harness('university_exam_eligibility_policy_versions');
    service = new UniversityExamEligibilityPolicyService(h.prisma);
  });

  it('refuses a school-scoped caller before any read', async () => {
    await expect(service.recordPolicy(SCHOOL_ONLY, dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(h.model.findFirst).not.toHaveBeenCalled();
  });

  it('writes the next version with trimmed notice under the tenant', async () => {
    h.model.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ policy_version: 2 });
    h.model.create.mockImplementation(async ({ data }) => data);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).resolves.toEqual({
      tenant_id: 't1',
      policy_version: 3,
      rule_refs: ['attendance', 'fees'],
      notice_text: 'Notice',
      recorded_by: 'u1',
      intent_id: INTENT,
    });
  });

  it('starts at version 1 and refuses a stale expected version', async () => {
    h.model.findFirst.mockResolvedValue(null);
    h.model.create.mockImplementation(async ({ data }) => data);
    await expect(
      service.recordPolicy(TENANT_WIDE, { ...dto, expected_version: 0 }),
    ).resolves.toMatchObject({ policy_version: 1 });
    await expect(service.recordPolicy(TENANT_WIDE, dto)).rejects.toThrow(
      'Eligibility policy changed',
    );
  });

  it('replays an intent with the same rules in any order, refuses different content', async () => {
    const existing = {
      rule_refs: ['fees', 'attendance'],
      notice_text: 'Notice',
    };
    h.model.findFirst.mockResolvedValue(existing);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).resolves.toBe(
      existing,
    );
    await expect(
      service.recordPolicy(TENANT_WIDE, { ...dto, rule_refs: ['fees'] }),
    ).rejects.toThrow('already used for another eligibility policy');
    await expect(
      service.recordPolicy(TENANT_WIDE, { ...dto, notice_text: 'Other' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.raw.$transaction).not.toHaveBeenCalled();
  });

  it('resolves a lost race to the winner, or to a version conflict, and rethrows the rest', async () => {
    const winner = { rule_refs: ['attendance', 'fees'], notice_text: 'Notice' };
    h.model.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(winner);
    h.raw.$transaction.mockRejectedValueOnce(P2002);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).resolves.toBe(winner);

    h.model.findFirst.mockResolvedValue(null);
    h.raw.$transaction.mockRejectedValueOnce(P2002);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).rejects.toThrow(
      'Eligibility policy changed',
    );

    const boom = new Error('down');
    h.raw.$transaction.mockRejectedValueOnce(boom);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).rejects.toBe(boom);
  });
});

describe('report suppression policy versions', () => {
  const dto = { intent_id: INTENT, expected_version: 0, min_cohort_size: 5 };
  let h: ReturnType<typeof harness>;
  let service: UniversityExamReportPolicyService;
  beforeEach(() => {
    h = harness('university_exam_report_policies');
    service = new UniversityExamReportPolicyService(h.prisma);
  });

  it('refuses a school-scoped caller', async () => {
    await expect(service.recordPolicy(SCHOOL_ONLY, dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('writes version 1 and refuses a stale expected version', async () => {
    h.model.findFirst.mockResolvedValue(null);
    h.model.create.mockImplementation(async ({ data }) => data);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).resolves.toEqual({
      tenant_id: 't1',
      policy_version: 1,
      min_cohort_size: 5,
      recorded_by: 'u1',
      intent_id: INTENT,
    });
    h.model.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ policy_version: 4 });
    await expect(service.recordPolicy(TENANT_WIDE, dto)).rejects.toThrow(
      'Report policy changed',
    );
  });

  it('replays an identical intent and refuses a different cohort size', async () => {
    h.model.findFirst.mockResolvedValue({ min_cohort_size: 5 });
    await expect(service.recordPolicy(TENANT_WIDE, dto)).resolves.toEqual({
      min_cohort_size: 5,
    });
    await expect(
      service.recordPolicy(TENANT_WIDE, { ...dto, min_cohort_size: 3 }),
    ).rejects.toThrow('already used for another report policy');
  });

  it('resolves a lost race to the winner, or a version conflict, and rethrows the rest', async () => {
    h.model.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ min_cohort_size: 5 });
    h.raw.$transaction.mockRejectedValueOnce(P2002);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).resolves.toEqual({
      min_cohort_size: 5,
    });
    h.model.findFirst.mockResolvedValue(null);
    h.raw.$transaction.mockRejectedValueOnce(P2002);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).rejects.toThrow(
      'Report policy changed',
    );
    const boom = new Error('down');
    h.raw.$transaction.mockRejectedValueOnce(boom);
    await expect(service.recordPolicy(TENANT_WIDE, dto)).rejects.toBe(boom);
  });
});
