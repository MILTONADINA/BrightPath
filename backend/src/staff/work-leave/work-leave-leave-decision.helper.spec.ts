import { Prisma } from '@prisma/client';
import { decideLeave, deriveIntent } from './work-leave-leave-decision.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  ACTOR,
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const req = (over: Record<string, unknown> = {}) => ({
  id: uuid(9),
  tenant_id: TENANT,
  organization_id: ORG,
  staff_id: STAFF_ID,
  requester_user_id: SUBJECT_USER,
  policy_version_id: uuid(50),
  leave_type_code: 'ANNUAL',
  category: 'ANNUAL',
  days: new Prisma.Decimal(2),
  state: 'REQUESTED',
  version: 1,
  ...over,
});
const body = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: uuid(2),
    expected_version: 1,
    outcome: 'APPROVED',
    reason: 'ok',
    ...over,
  }) as never;

function decider(request = req(), balance = '5') {
  const f = fakeDeps({
    ports: { conflicts: { isConflicted: async () => false } },
  });
  f.prisma.leave_requests.findFirst.mockResolvedValue(request);
  f.prisma.leave_balance_ledger.aggregate.mockResolvedValue({
    _sum: { days: new Prisma.Decimal(balance) },
  });
  return f;
}

describe('decideLeave', () => {
  it('answers 404 outside the tenant and refuses another school', async () => {
    const f = decider();
    f.prisma.leave_requests.findFirst.mockResolvedValue(null);
    await expect(
      decideLeave(f.deps, actor, uuid(9), body()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    f.prisma.leave_requests.findFirst.mockResolvedValue(
      req({ organization_id: OTHER_ORG }),
    );
    await expect(
      decideLeave(f.deps, actor, uuid(9), body()),
    ).rejects.toBeDefined();
    expect(f.prisma.leave_decisions.create).not.toHaveBeenCalled();
  });

  it('replays the committed decision for a lost response without a second debit', async () => {
    const f = decider();
    const prior = {
      id: 'd1',
      decided_by: ACTOR,
      leave_request_id: uuid(9),
      request_version: 1,
      outcome: 'APPROVED',
      approved_days: new Prisma.Decimal(2),
      reason: 'ok',
      appeal_of_id: null,
      created_at: new Date(),
      request_digest: requestDigest({
        requestId: uuid(9),
        ...(body() as object),
      }),
    };
    f.prisma.leave_decisions.findFirst.mockResolvedValue(prior);
    await expect(
      decideLeave(f.deps, actor, uuid(9), body()),
    ).resolves.toMatchObject({ id: 'd1' });
    expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
  });

  it('refuses a legacy request with no policy version and a non-decidable state', async () => {
    const f = decider(req({ policy_version_id: null }));
    await expect(
      decideLeave(f.deps, actor, uuid(9), body()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
    f.prisma.leave_requests.findFirst.mockResolvedValue(
      req({ state: 'APPROVED' }),
    );
    await expect(
      decideLeave(f.deps, actor, uuid(9), body()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.EXISTS' });
  });

  it('a rejection writes a decision but no ledger entry', async () => {
    const f = decider();
    await decideLeave(f.deps, actor, uuid(9), body({ outcome: 'REJECTED' }));
    expect(
      f.prisma.leave_decisions.create.mock.calls[0][0].data.approved_days.toString(),
    ).toBe('0');
    expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
    expect(auditedTypes(f.audit)).toEqual(['leave.decided']);
  });

  it('a decision on an appeal refunds the prior debit with a derived intent, then debits', async () => {
    const f = decider(req({ state: 'APPEALED', version: 3 }), '0');
    f.prisma.leave_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'prev',
        approved_days: new Prisma.Decimal(1),
      });
    await decideLeave(
      f.deps,
      actor,
      uuid(9),
      body({
        expected_version: 3,
        outcome: 'PARTLY_APPROVED',
        approved_days: '1',
      }),
    );
    const entries = f.prisma.leave_balance_ledger.create.mock.calls.map(
      (c) => c[0].data,
    );
    expect(entries.map((e) => [e.entry_type, e.days.toString()])).toEqual([
      ['REFUND', '1'],
      ['DEBIT', '-1'],
    ]);
    expect(entries[0].intent_id).toBe(deriveIntent(uuid(2), 'refund'));
    expect(
      f.prisma.leave_decisions.create.mock.calls[0][0].data.appeal_of_id,
    ).toBe('prev');
  });

  it('a requester deciding their own leave is refused and audited', async () => {
    const f = decider();
    await expect(
      decideLeave(
        f.deps,
        { ...actor, actorUserId: SUBJECT_USER },
        uuid(9),
        body(),
      ),
    ).rejects.toBeDefined();
    expect(f.prisma.leave_decisions.create).not.toHaveBeenCalled();
    expect(
      auditedTypes(f.audit).some((t) =>
        t.startsWith('work_leave_refusal:leave.decide'),
      ),
    ).toBe(true);
  });

  it('a duplicate decision on the version key is reported as existing; other errors propagate', async () => {
    const f = decider();
    f.prisma.leave_decisions.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      decideLeave(f.deps, actor, uuid(9), body()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.EXISTS' });
    f.prisma.leave_decisions.create.mockRejectedValueOnce(new Error('db down'));
    await expect(decideLeave(f.deps, actor, uuid(9), body())).rejects.toThrow(
      'db down',
    );
  });
});

describe('deriveIntent', () => {
  it('is deterministic, purpose-specific and UUIDv4-shaped', () => {
    const a = deriveIntent(uuid(2), 'refund');
    expect(a).toBe(deriveIntent(uuid(2), 'refund'));
    expect(a).not.toBe(deriveIntent(uuid(2), 'other'));
    expect(a).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
