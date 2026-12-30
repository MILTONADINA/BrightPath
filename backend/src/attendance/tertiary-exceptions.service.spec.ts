import { tertiaryRequestDigest } from './tertiary-attendance-decisions.helper';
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
      service.decide(
        actor(APPROVER),
        'exception-1',
        { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
        now,
      ),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    expect(prisma.academic_exceptions.updateMany).not.toHaveBeenCalled();
  });

  it('US-86.7 the requester cannot approve their own exception', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    await expect(
      service.decide(
        actor(REQUESTER),
        'exception-1',
        { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
        now,
      ),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED',
    });
  });

  it('US-86.7 an expired exception cannot be approved', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(
      stored({ expires_at: now }),
    );
    await expect(
      service.decide(
        actor(APPROVER),
        'exception-1',
        { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
        now,
      ),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.EXCEPTION.EXPIRED' });
  });

  it('US-86.7 a valid approval by a distinct capability holder is recorded with audit', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    prisma.academic_exceptions.findFirstOrThrow.mockResolvedValue(
      stored({ state: 'APPROVED', approved_by: APPROVER, decided_at: now }),
    );
    const view = await service.decide(
      actor(APPROVER),
      'exception-1',
      { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
      now,
    );
    expect(view).toMatchObject({ state: 'APPROVED', approved_by: APPROVER });
    expect(prisma.academic_exceptions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ state: 'REQUESTED' }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });

  it('FR-008 a stale rule base denies approval', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    approvedRule(prisma, { EXCEPTION: RULES.EXCEPTION });
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    await expect(
      service.decide(
        actor(APPROVER),
        'exception-1',
        { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
        now,
      ),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.BASE.STALE' });
  });

  it('FR-008 a request beyond the policy validity is refused', async () => {
    grant(prisma, 'tertiary.attendance.exception.request');
    await expect(
      service.request(
        actor(REQUESTER),
        {
          intent_id: INTENT,
          learner_id: LEARNER,
          exam_ref: EXAM,
          exam_version: 2,
          rule_id: RULE,
          exception_policy_id: POLICY,
          reason: 'hardship',
          evidence_refs: ['ev-1'],
          expires_at: '2027-06-01T00:00:00Z',
        },
        now,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });

  const requestDto = {
    intent_id: INTENT,
    learner_id: LEARNER,
    exam_ref: EXAM,
    exam_version: 2,
    rule_id: RULE,
    exception_policy_id: POLICY,
    reason: 'documented hardship',
    evidence_refs: ['ev-1'],
    expires_at: '2026-12-01T00:00:00Z',
  };

  it('records a request and audits the learner and exam', async () => {
    grant(prisma, 'tertiary.attendance.exception.request');
    prisma.academic_exceptions.create.mockImplementation(({ data }) =>
      Promise.resolve({ ...stored(), ...data, id: 'exception-1' }),
    );
    const view = await service.request(actor(REQUESTER), requestDto, now);
    expect(view).toMatchObject({
      id: 'exception-1',
      state: 'REQUESTED',
      supersedes_id: null,
    });
    expect(prisma.academic_exceptions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: actor().tenantId,
          organization_id: actor().organizationId,
          supersedes_id: null,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });

  it('refuses to supersede an exception that is not in this leaf', async () => {
    grant(prisma, 'tertiary.attendance.exception.request');
    await expect(
      service.request(
        actor(REQUESTER),
        { ...requestDto, supersedes_id: 'missing' },
        now,
      ),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND' });
    expect(prisma.academic_exceptions.create).not.toHaveBeenCalled();
  });

  it('links a request to the previous exception for the same learner and exam', async () => {
    grant(prisma, 'tertiary.attendance.exception.request');
    prisma.academic_exceptions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'prev' });
    prisma.academic_exceptions.create.mockImplementation(({ data }) =>
      Promise.resolve({ ...stored(), ...data, id: 'exception-2' }),
    );
    await service.request(
      actor(REQUESTER),
      { ...requestDto, supersedes_id: 'prev' },
      now,
    );
    expect(prisma.academic_exceptions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ supersedes_id: 'prev' }),
      }),
    );
  });

  it('replays a decision intent with the same digest', async () => {
    const dto = {
      intent_id: INTENT,
      outcome: 'APPROVED' as const,
      reason: 'ok',
    };
    prisma.academic_exceptions.findFirst.mockResolvedValue(
      stored({
        decision_intent_id: INTENT,
        decision_digest: tertiaryRequestDigest({ id: 'exception-1', ...dto }),
        state: 'APPROVED',
      }),
    );
    const view = await service.decide(actor(APPROVER), 'exception-1', dto, now);
    expect(view.state).toBe('APPROVED');
    expect(prisma.academic_exceptions.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a decision intent reused with a different body', async () => {
    prisma.academic_exceptions.findFirst.mockResolvedValue(
      stored({ decision_intent_id: INTENT, decision_digest: 'other-digest' }),
    );
    await expect(
      service.decide(
        actor(APPROVER),
        'exception-1',
        { intent_id: INTENT, outcome: 'REJECTED', reason: 'no' },
        now,
      ),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('treats a lost update as already decided', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    prisma.academic_exceptions.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.decide(
        actor(APPROVER),
        'exception-1',
        { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
        now,
      ),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT' });
  });

  it('marks the previous exception superseded when an approval replaces it', async () => {
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(
      stored({ supersedes_id: 'prev' }),
    );
    prisma.academic_exceptions.findFirstOrThrow.mockResolvedValue(
      stored({ state: 'APPROVED', supersedes_id: 'prev' }),
    );
    await service.decide(
      actor(APPROVER),
      'exception-1',
      { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
      now,
    );
    expect(prisma.academic_exceptions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'prev', state: 'APPROVED' }),
        data: { state: 'SUPERSEDED' },
      }),
    );
  });

  describe('replay, missing policy and decided-state guards', () => {
    const req = {
      intent_id: INTENT,
      learner_id: LEARNER,
      exam_ref: EXAM,
      exam_version: 2,
      rule_id: RULE,
      exception_policy_id: POLICY,
      reason: 'documented hardship',
      evidence_refs: ['ev-1'],
      expires_at: '2026-12-01T00:00:00Z',
    };

    it('replays a request whose intent already committed, creating nothing', async () => {
      grant(prisma, 'tertiary.attendance.exception.request');
      prisma.academic_exceptions.findFirst.mockResolvedValue({
        ...stored(),
        request_digest: tertiaryRequestDigest(req),
      });
      const view = await service.request(actor(REQUESTER), req, now);
      expect(view.state).toBe('REQUESTED');
      expect(prisma.academic_exceptions.create).not.toHaveBeenCalled();
    });

    it('refuses a request when no approved exception policy exists', async () => {
      grant(prisma, 'tertiary.attendance.exception.request');
      approvedRule(prisma, { ELIGIBILITY: RULES.ELIGIBILITY });
      await expect(
        service.request(actor(REQUESTER), req, now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.POLICY.MISSING',
      });
      expect(prisma.academic_exceptions.create).not.toHaveBeenCalled();
    });

    it('answers not found when deciding an exception outside the leaf', async () => {
      prisma.academic_exceptions.findFirst.mockResolvedValue(null);
      await expect(
        service.decide(
          actor(APPROVER),
          'missing',
          { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
          now,
        ),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
      expect(prisma.academic_exceptions.updateMany).not.toHaveBeenCalled();
    });

    it('refuses to decide an exception that was already decided under another intent', async () => {
      grant(prisma, 'tertiary.attendance.exception.approve');
      prisma.academic_exceptions.findFirst.mockResolvedValue(
        stored({ state: 'APPROVED', decision_intent_id: 'other-intent' }),
      );
      await expect(
        service.decide(
          actor(APPROVER),
          'exception-1',
          { intent_id: INTENT, outcome: 'REJECTED', reason: 'no' },
          now,
        ),
      ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT' });
      expect(prisma.academic_exceptions.updateMany).not.toHaveBeenCalled();
    });
  });
});
