import { TertiaryExamEligibilityService } from './tertiary-exam-eligibility.service';
import {
  actor,
  approvedRule,
  asPrisma,
  EXAM,
  grant,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const query = { learner_id: LEARNER, exam_version: 2, rule_id: RULE };
const decision = (state: string, examVersion = 2) => ({
  id: 'decision-1',
  state,
  exam_ref: EXAM,
  exam_version: examVersion,
  rule_id: RULE,
});

describe('FR-007 / US-86.6 exam registration eligibility is a versioned reasoned decision', () => {
  let prisma: PrismaMock;
  let service: TertiaryExamEligibilityService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryExamEligibilityService(asPrisma(prisma));
    grant(prisma, 'tertiary.attendance.eligibility.read');
    learnerExists(prisma);
  });

  it('FR-007 a missing rule is PENDING, never INELIGIBLE', async () => {
    await expect(service.check(actor(), EXAM, query)).resolves.toMatchObject({
      state: 'PENDING',
      source: 'policy_missing',
    });
  });

  it('US-86.6 a programme that does not require attendance stays eligible on that dimension', async () => {
    approvedRule(prisma, {
      ELIGIBILITY: { requires_attendance: false, attended_statuses: [] },
    });
    await expect(service.check(actor(), EXAM, query)).resolves.toMatchObject({
      state: 'ELIGIBLE',
      source: 'not_required',
    });
  });

  it('US-86.6 an open appeal keeps APPEALED instead of the decided INELIGIBLE', async () => {
    approvedRule(prisma, {
      ELIGIBILITY: {
        requires_attendance: true,
        attended_statuses: ['PRESENT'],
      },
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      decision('INELIGIBLE'),
    );
    prisma.attendance_decision_appeals.findFirst.mockResolvedValue({
      id: 'appeal-1',
    });
    await expect(service.check(actor(), EXAM, query)).resolves.toMatchObject({
      state: 'APPEALED',
    });
  });

  it('US-86.6 pending evidence keeps the recorded PENDING state', async () => {
    approvedRule(prisma, {
      ELIGIBILITY: {
        requires_attendance: true,
        attended_statuses: ['PRESENT'],
      },
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      decision('PENDING'),
    );
    await expect(service.check(actor(), EXAM, query)).resolves.toMatchObject({
      state: 'PENDING',
      source: 'decision',
    });
  });

  it('FR-007 a decision for another exam version answers stale (409)', async () => {
    approvedRule(prisma, {
      ELIGIBILITY: {
        requires_attendance: true,
        attended_statuses: ['PRESENT'],
      },
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      decision('ELIGIBLE', 1),
    );
    await expect(service.check(actor(), EXAM, query)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.BASE.STALE',
    });
  });

  it('FR-008 an approved unexpired exception for exactly this scope overrides INELIGIBLE', async () => {
    approvedRule(prisma, {
      ELIGIBILITY: {
        requires_attendance: true,
        attended_statuses: ['PRESENT'],
      },
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      decision('INELIGIBLE'),
    );
    prisma.academic_exceptions.findFirst.mockResolvedValue({
      id: 'exception-1',
    });
    const now = new Date('2026-11-10T00:00:00Z');
    await expect(
      service.check(actor(), EXAM, query, now),
    ).resolves.toMatchObject({
      state: 'OVERRIDDEN',
      source: 'exception',
      exception_id: 'exception-1',
    });
    expect(prisma.academic_exceptions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          exam_version: 2,
          rule_id: RULE,
          state: 'APPROVED',
          expires_at: { gt: now },
        }),
      }),
    );
  });
});
