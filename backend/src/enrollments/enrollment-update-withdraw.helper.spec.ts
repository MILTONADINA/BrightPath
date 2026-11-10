import { BadRequestException } from '@nestjs/common';
import * as guard from './enrollment-status-guard';
import { applyEnrollmentUpdate } from './enrollment-update-transition.helper';
import { WITHDRAW_RULE_SET_VERSION } from './enrollment-withdraw-effective-date.helper';

// FR-009 (feature-22): the PATCH status path records the withdrawal's reason,
// effective day, policy version and intent id on the same audit row.

jest.mock('./enrollment-status-guard', () => ({
  applyActiveTransition: jest.fn(
    async (_tx: unknown, _tenant: string, id: string, data: object) => ({
      id,
      ...data,
    }),
  ),
}));

const applyActiveTransition = jest.mocked(guard.applyActiveTransition);

const TZ = 'Africa/Nairobi';
const TENANT = 'tenant-1';
const ID = '00000000-0000-4000-8000-0000000000dd';
const INTENT = '00000000-0000-4000-8000-0000000000cc';
const ACTOR = 'actor-1';

function localDay(offsetDays: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(
    new Date(Date.now() + offsetDays * 86_400_000),
  );
}

function makeDb() {
  const tx = {};
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: TZ }) },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const querySvc = {
    verifyEnrollmentOwnership: jest.fn().mockResolvedValue({ id: ID }),
  };
  return { prisma, audit, querySvc, tx };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('applyEnrollmentUpdate: withdrawal via PATCH', () => {
  it('records the effective day in transfer_details and the audit row', async () => {
    const { prisma, audit, querySvc, tx } = makeDb();

    await applyEnrollmentUpdate(
      prisma as never,
      querySvc as never,
      TENANT,
      ID,
      {
        status: 'withdrawn',
        withdrawal_date: '2026-01-15',
        withdrawal_reason: 'Moved',
        intent_id: INTENT,
      },
      audit as never,
      ACTOR,
    );

    expect(applyActiveTransition).toHaveBeenCalledWith(tx, TENANT, ID, {
      status: 'withdrawn',
      transfer_details: {
        withdrawal_reason: 'Moved',
        withdrawn_at: expect.any(String),
        withdrawal_effective_date: '2026-01-15',
      },
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: ACTOR,
        action: 'UPDATE',
        resourceType: 'Enrollment',
        resourceId: ID,
        changes: {
          status: 'withdrawn',
          reason: 'Moved',
          effective_date: '2026-01-15',
          policy_version: WITHDRAW_RULE_SET_VERSION,
          intent_id: INTENT,
        },
      }),
      { tx },
    );
  });

  it('refuses a withdrawal with no effective day before any write', async () => {
    const { prisma, audit, querySvc } = makeDb();

    await expect(
      applyEnrollmentUpdate(
        prisma as never,
        querySvc as never,
        TENANT,
        ID,
        { status: 'withdrawn', intent_id: INTENT },
        audit as never,
        ACTOR,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(applyActiveTransition).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('refuses a withdrawal with no intent id before any write', async () => {
    const { prisma, audit, querySvc } = makeDb();

    await expect(
      applyEnrollmentUpdate(
        prisma as never,
        querySvc as never,
        TENANT,
        ID,
        { status: 'withdrawn', withdrawal_date: '2026-01-15' },
        audit as never,
        ACTOR,
      ),
    ).rejects.toThrow(
      'effective_date and intent_id are required for withdrawal',
    );
    expect(applyActiveTransition).not.toHaveBeenCalled();
  });

  it('refuses an effective day after today in the tenant timezone', async () => {
    const { prisma, audit, querySvc } = makeDb();

    await expect(
      applyEnrollmentUpdate(
        prisma as never,
        querySvc as never,
        TENANT,
        ID,
        {
          status: 'withdrawn',
          withdrawal_date: localDay(1),
          withdrawal_reason: 'Moved',
          intent_id: INTENT,
        },
        audit as never,
        ACTOR,
      ),
    ).rejects.toThrow('Withdrawal effective date cannot be after today');
    expect(applyActiveTransition).not.toHaveBeenCalled();
  });

  // FR-009: the reason is required on every withdrawal path; there is no
  // "Not specified" default. A withdrawal without a reason touches no row.
  it.each([undefined, '   '])(
    'refuses a withdrawal with reason %p and writes nothing',
    async (reason) => {
      const { prisma, audit, querySvc } = makeDb();

      await expect(
        applyEnrollmentUpdate(
          prisma as never,
          querySvc as never,
          TENANT,
          ID,
          {
            status: 'withdrawn',
            withdrawal_date: '2026-01-15',
            withdrawal_reason: reason,
            intent_id: INTENT,
          },
          audit as never,
          ACTOR,
        ),
      ).rejects.toThrow('withdrawal_reason is required for withdrawal');
      expect(applyActiveTransition).not.toHaveBeenCalled();
      expect(audit.logAwait).not.toHaveBeenCalled();
    },
  );

  it('audits the reason the admin gave, with the day and intent', async () => {
    const { prisma, audit, querySvc, tx } = makeDb();

    await applyEnrollmentUpdate(
      prisma as never,
      querySvc as never,
      TENANT,
      ID,
      {
        status: 'withdrawn',
        withdrawal_date: '2026-01-15',
        withdrawal_reason: 'Moved away',
        intent_id: INTENT,
      },
      audit as never,
      ACTOR,
    );

    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          reason: 'Moved away',
          effective_date: '2026-01-15',
          intent_id: INTENT,
        }),
      }),
      { tx },
    );
  });
});
