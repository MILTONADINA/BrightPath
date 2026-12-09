import { createStaffDatabaseRows } from './staff-core-create.helper';
import { fenceStaffExit } from './staff-offboarding.helper';
import { authorizeStaffExit } from './staff-offboarding-authorization.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { SupabaseClient } from '@supabase/supabase-js';

const asPrisma = (value: unknown) => value as PrismaService;
const asSupabase = (value: unknown) => value as SupabaseClient;

// Feature 36 FR-002: the staff seat is held/committed through the quota
// reservation helper inside the staff transaction; this spec fakes the seat
// ledger and asserts staff behaviour only.
jest.mock('../tenancy-lifecycle/quota-reservation.helper', () => ({
  ...jest.requireActual('../tenancy-lifecycle/quota-reservation.helper'),
  holdSeatsInTransaction: jest.fn().mockResolvedValue({ id: 'seat-held-1' }),
  commitHeldSeatsInTransaction: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../auth/tenant-owner-continuity.guard', () => ({
  assertOwnerRemainsAfterUserRemoval: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../auth/session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 0 }),
}));
jest.mock('./staff-offboarding-authorization.helper', () => ({
  ...jest.requireActual('./staff-offboarding-authorization.helper'),
  authorizeStaffExit: jest
    .fn()
    .mockResolvedValue({ tenantWide: true, organizationIds: [] }),
}));

/**
 * FR-004 (BP-AUDIT-WRITE-001 / BP-AUDIT-ATOMICITY-001 / BP-GLOBAL-AC-007):
 * the hire and the exit fence write their audit fact on the SAME transaction
 * handle as the effect, carrying opaque identifiers only.
 */
const PERSONAL = [
  'amina@example.test',
  'Amina Okafor',
  '+234800000000',
  'teacher',
];

function expectOpaque(payload: unknown) {
  const text = JSON.stringify(payload);
  for (const value of PERSONAL) expect(text).not.toContain(value);
  expect(text).not.toMatch(/email|phone|full_name|password|token/i);
}

describe('FR-004 staff audit facts are atomic and opaque', () => {
  it('writes the hire audit on the creating transaction without personal data', async () => {
    const tx = {
      security_audit_events: { findMany: jest.fn().mockResolvedValue([]) },
      profiles: { create: jest.fn().mockResolvedValue({}) },
      public_users: { create: jest.fn().mockResolvedValue({}) },
      staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const auditService = { log: jest.fn() };

    await createStaffDatabaseRows({
      tx: tx as never,
      auditService: auditService as never,
      createStaffDto: {
        fullName: 'Amina Okafor',
        email: 'amina@example.test',
        phone: '+234800000000',
        role: 'teacher',
        hireDate: '2026-11-01',
      } as never,
      creatorId: 'admin-1',
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      userId: 'user-1',
      staffNumber: 'ST-0001',
    });

    expect(auditService.log).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    const data = tx.audit_logs.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 'tenant-1',
      school_id: 'org-1',
      user_id: 'admin-1',
      action: 'staff.hire',
      resource_type: 'staff',
      resource_id: 'staff-1',
    });
    expectOpaque(data.changes);
  });

  it('writes the fence audit inside the fencing transaction', async () => {
    const tx = {
      hr_exit_transitions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'exit-1',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          employment_id: 'emp-1',
          state: 'scheduled',
          effective_at: new Date('2026-11-01T00:00:00Z'),
          actor_id: 'admin-1',
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      hr_employments: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'emp-1', staff_id: 'staff-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      staff: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'staff-1',
          user_id: null,
          organization_id: 'org-1',
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const transaction = jest.fn((fn: (t: typeof tx) => unknown) => fn(tx));

    await fenceStaffExit(
      { $transaction: transaction } as never,
      {} as never,
      'tenant-1',
      'exit-1',
      new Date('2026-11-12T00:00:00Z'),
    );

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    const data = tx.audit_logs.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      action: 'employment.exit.fence',
      resource_type: 'hr_exit_transition',
      resource_id: 'exit-1',
      school_id: 'org-1',
    });
    expectOpaque(data.changes);
  });
});

// ADR-006 decision 5 + CTO-STAFF-EXIT-AUDIT-001: the fence audit names the
// exit transition by opaque id and the scope kind, and never carries the
// free-text exit reason stored on hr_exit_transitions.
const REASON = 'Dismissed after the disciplinary hearing of 2026-10-03';

function reasonedExitTx() {
  return {
    hr_exit_transitions: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'exit-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        employment_id: 'emp-1',
        state: 'scheduled',
        effective_at: new Date('2026-11-01T00:00:00Z'),
        actor_id: 'admin-1',
        reason: REASON,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    hr_employments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'emp-1', staff_id: 'staff-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'staff-1',
        user_id: null,
        organization_id: 'org-1',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

async function fenceAuditChanges(tx: ReturnType<typeof reasonedExitTx>) {
  const transaction = jest.fn((fn: (t: typeof tx) => unknown) => fn(tx));
  await fenceStaffExit(
    asPrisma({ $transaction: transaction }),
    asSupabase({}),
    'tenant-1',
    'exit-1',
    new Date('2026-11-12T00:00:00Z'),
  );
  return tx.audit_logs.create.mock.calls[0][0].data.changes;
}

describe('FR-004 fence audit names the transition and scope, not the reason', () => {
  beforeEach(() => jest.clearAllMocks());

  it('fence audit carries the transition reference and tenant scope, never the exit reason', async () => {
    jest
      .mocked(authorizeStaffExit)
      .mockResolvedValueOnce({ tenantWide: true, organizationIds: [] });
    const changes = await fenceAuditChanges(reasonedExitTx());

    expect(changes).toMatchObject({
      transition_ref: 'exit-1',
      scope: 'tenant',
    });
    expect(JSON.stringify(changes)).not.toContain(REASON);
  });

  it('fence audit carries the transition reference and school scope, never the exit reason', async () => {
    jest
      .mocked(authorizeStaffExit)
      .mockResolvedValueOnce({ tenantWide: false, organizationIds: ['org-1'] });
    const changes = await fenceAuditChanges(reasonedExitTx());

    expect(changes).toMatchObject({
      transition_ref: 'exit-1',
      scope: 'school',
    });
    expect(JSON.stringify(changes)).not.toContain(REASON);
  });
});
