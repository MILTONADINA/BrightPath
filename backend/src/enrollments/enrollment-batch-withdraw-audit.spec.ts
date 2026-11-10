import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { WITHDRAW_RULE_SET_VERSION } from './enrollment-withdraw-effective-date.helper';
import { withdrawItemIntentId } from './enrollment-withdraw-item-intent';

// FR-009 (feature-22): POST /enrollments/batch-withdraw refuses a batch without
// an effective day, and every withdrawn item is audited with the reason, the
// effective day, the policy version and the batch intent id.

const TZ = 'Africa/Nairobi';
const TENANT = 'tenant-1';
const ACTOR = 'actor-1';
const INTENT = '00000000-0000-4000-8000-0000000000bb';
const ENR = '00000000-0000-4000-8000-0000000000aa';

function makeDb() {
  const tx = {
    student_enrollments: {
      findMany: jest.fn().mockResolvedValue([{ id: ENR }]),
      updateManyAndReturn: jest.fn().mockResolvedValue([{ id: ENR }]),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: TZ }) },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return { prisma, audit, tx };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('EnrollmentsBulkService.batchWithdraw (FR-009)', () => {
  it('refuses a batch with no effective day and touches no row', async () => {
    const { prisma, audit, tx } = makeDb();
    const svc = new EnrollmentsBulkService(prisma as never, audit as never);

    await expect(
      svc.batchWithdraw(TENANT, [ENR], 'moved away', ACTOR, {
        effective_date: undefined as never,
        intent_id: INTENT,
      }),
    ).rejects.toThrow('effective_date is not a valid calendar date');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(tx.student_enrollments.updateManyAndReturn).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('refuses an effective day after today and touches no row', async () => {
    const { prisma, audit, tx } = makeDb();
    const svc = new EnrollmentsBulkService(prisma as never, audit as never);
    const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(
      new Date(Date.now() + 86_400_000),
    );

    await expect(
      svc.batchWithdraw(TENANT, [ENR], 'moved away', ACTOR, {
        effective_date: tomorrow,
        intent_id: INTENT,
      }),
    ).rejects.toThrow('Withdrawal effective date cannot be after today');
    expect(tx.student_enrollments.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('stores the effective day on the row and audits reason, day, policy version and intent', async () => {
    const { prisma, audit, tx } = makeDb();
    const svc = new EnrollmentsBulkService(prisma as never, audit as never);

    const results = await svc.batchWithdraw(
      TENANT,
      [ENR],
      'moved away',
      ACTOR,
      {
        effective_date: '2026-01-15',
        intent_id: INTENT,
      },
    );

    expect(results).toEqual([{ enrollmentId: ENR, success: true }]);
    expect(tx.student_enrollments.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'withdrawn',
          transfer_details: expect.objectContaining({
            withdrawal_reason: 'moved away',
            withdrawal_effective_date: '2026-01-15',
          }),
        }),
      }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: ACTOR,
        action: 'UPDATE',
        resourceType: 'Enrollment',
        resourceId: ENR,
        changes: {
          status: 'withdrawn',
          reason: 'moved away',
          effective_date: '2026-01-15',
          policy_version: WITHDRAW_RULE_SET_VERSION,
          intent_id: withdrawItemIntentId(INTENT, ENR),
        },
      }),
      { tx: tx },
    );
  });

  it('replays the same batch to identical per-item ids with no second effect (FR-010)', async () => {
    const { prisma, audit, tx } = makeDb();
    const svc = new EnrollmentsBulkService(prisma as never, audit as never);
    const withdrawal = { effective_date: '2026-01-15', intent_id: INTENT };

    await svc.batchWithdraw(TENANT, [ENR], 'moved away', ACTOR, withdrawal);
    // The replay finds the row already withdrawn: the compare-and-set wins nothing.
    tx.student_enrollments.updateManyAndReturn.mockResolvedValueOnce([]);
    const replay = await svc.batchWithdraw(
      TENANT,
      [ENR],
      'moved away',
      ACTOR,
      withdrawal,
    );

    expect(replay).toEqual([
      {
        enrollmentId: ENR,
        success: false,
        error: 'Enrollment is not active',
      },
    ]);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    const itemIds = audit.logAwait.mock.calls.map(
      (call) =>
        (call[0] as { changes: { intent_id: string } }).changes.intent_id,
    );
    expect(itemIds).toEqual([withdrawItemIntentId(INTENT, ENR)]);
  });

  it('audits each learner with its own item intent id', async () => {
    const OTHER = '00000000-0000-4000-8000-0000000000cc';
    const { prisma, audit, tx } = makeDb();
    tx.student_enrollments.findMany.mockResolvedValueOnce([
      { id: ENR },
      { id: OTHER },
    ]);
    tx.student_enrollments.updateManyAndReturn.mockResolvedValueOnce([
      { id: ENR },
      { id: OTHER },
    ]);
    const svc = new EnrollmentsBulkService(prisma as never, audit as never);

    await svc.batchWithdraw(TENANT, [ENR, OTHER], 'moved away', ACTOR, {
      effective_date: '2026-01-15',
      intent_id: INTENT,
    });

    const ids = audit.logAwait.mock.calls.map(
      (call) =>
        (call[0] as { changes: { intent_id: string } }).changes.intent_id,
    );
    expect(ids).toEqual([
      withdrawItemIntentId(INTENT, ENR),
      withdrawItemIntentId(INTENT, OTHER),
    ]);
    expect(new Set(ids).size).toBe(2);
    expect(ids).not.toContain(INTENT);
  });
});
