import { TertiaryExceptionsService } from './tertiary-exceptions.service';
import {
  actor,
  approvedRule,
  asPrisma,
  EXAM,
  grant,
  INTENT,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const REQUESTER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const APPROVER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const POLICY = '99999999-9999-4999-8999-999999999999';
const now = new Date('2026-11-10T00:00:00Z');

const stored = (overrides: Record<string, unknown> = {}) => ({
  id: 'exception-1',
  learner_id: LEARNER,
  exam_ref: EXAM,
  exam_version: 2,
  rule_id: RULE,
  exception_policy_id: POLICY,
  reason: 'documented hardship',
  evidence_refs: ['ev-1'],
  state: 'REQUESTED',
  requested_by: REQUESTER,
  approved_by: null,
  expires_at: new Date('2026-12-01T00:00:00Z'),
  decided_at: null,
  supersedes_id: null,
  decision_intent_id: null,
  decision_digest: null,
  ...overrides,
});

const RULES = {
  ELIGIBILITY: { requires_attendance: true, attended_statuses: ['PRESENT'] },
  EXCEPTION: { minimum_evidence_items: 1, max_validity_days: 60 },
};

describe('FR-008 / US-86.7 academic exceptions are bounded, reasoned, expiring and appealable', () => {
  let prisma: PrismaMock;
  let service: TertiaryExceptionsService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryExceptionsService(asPrisma(prisma));
    learnerExists(prisma);
    approvedRule(prisma, RULES);
  });

  it('FR-008 an administrator title without the exception capability is denied', async () => {
    grant(prisma);
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    await expect(
      service.decide(actor(APPROVER), 'exception-1', { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' }, now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED' });
    expect(prisma.academic_exceptions.updateMany).not.toHaveBeenCalled();
  });

  it('US-86.7 the requester cannot approve their own exception', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    await expect(
      service.decide(actor(REQUESTER), 'exception-1', { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' }, now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED' });
  });

  it('US-86.7 an expired exception cannot be approved', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored({ expires_at: now }));
    await expect(
      service.decide(actor(APPROVER), 'exception-1', { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' }, now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.EXCEPTION.EXPIRED' });
  });

  it('US-86.7 a valid approval by a distinct capability holder is recorded with audit', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    prisma.academic_exceptions.findFirstOrThrow.mockResolvedValue(
      stored({ state: 'APPROVED', approved_by: APPROVER, decided_at: now }),
    );
    const view = await service.decide(
      actor(APPROVER), 'exception-1', { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' }, now,
    );
    expect(view).toMatchObject({ state: 'APPROVED', approved_by: APPROVER });
    expect(prisma.academic_exceptions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ state: 'REQUESTED' }) }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });

  it('FR-008 a stale rule base denies approval', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    approvedRule(prisma, { EXCEPTION: RULES.EXCEPTION });
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    await expect(
      service.decide(actor(APPROVER), 'exception-1', { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' }, now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.BASE.STALE' });
  });

  it('FR-008 a request beyond the policy validity is refused', async () => {
    grant(prisma, 'tertiary.attendance.exception.request');
    await expect(
      service.request(actor(REQUESTER), {
        intent_id: INTENT,
        learner_id: LEARNER,
        exam_ref: EXAM,
        exam_version: 2,
        rule_id: RULE,
        exception_policy_id: POLICY,
        reason: 'hardship',
        evidence_refs: ['ev-1'],
        expires_at: '2027-06-01T00:00:00Z',
      }, now),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });
});
