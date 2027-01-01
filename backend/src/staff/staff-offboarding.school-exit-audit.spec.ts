import { fenceStaffExit } from './staff-offboarding.helper';
import { scheduleExitIn } from './employment-relationships-exit.helper';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import type { EmploymentTx } from './employment-relationships.helper';
import type { EmploymentRelationshipsExitDto } from './dto/employment-relationships.dto';
import type { PrismaService } from '../prisma/prisma.service';
import type { SupabaseClient } from '@supabase/supabase-js';
import { noCanonicalGrants } from './no-canonical-grants.spec-helper';

const asPrisma = (value: unknown) => value as PrismaService;
const asSupabase = (value: unknown) => value as SupabaseClient;
const asTx = (value: unknown) => value as EmploymentTx;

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
    .mockResolvedValue({ tenantWide: false, organizationIds: ['org-1'] }),
}));

/**
 * PROFILE-R2 item 5 (row 9, school-scoped staff exit). The exit audit rows
 * (employment.exit.schedule, employment.exit.fence) name the transition and the
 * scope kind and nothing else; the free-text reason stays on
 * hr_exit_transitions. A sibling-school grant of the same person survives a
 * school-scoped fence.
 */
const REASON = 'Dismissed after the disciplinary hearing of 2026-10-03';
const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const SIBLING_SCHOOL = 'org-2';
const EXIT_ID = 'exit-school-1';

function exitTx(opts: { siblingGrantsRemaining: number }) {
  const audit = jest.fn().mockResolvedValue({});
  return {
    hr_exit_transitions: {
      findFirst: jest.fn().mockResolvedValue({
        id: EXIT_ID,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        employment_id: 'emp-1',
        state: 'scheduled',
        effective_at: new Date('2026-11-01T00:00:00Z'),
        actor_id: 'admin-1',
        reason: REASON,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn(),
    },
    hr_employment_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    hr_employments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'emp-1', staff_id: 'staff-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: SCHOOL,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    user_roles: {
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(opts.siblingGrantsRemaining),
    },
    profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    subject_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    dormitories: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    $executeRaw: jest.fn().mockResolvedValue(1),
    // The principal authority bump reads back its new generation (ASSIGNMENT).
    $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(1) }]),
    audit_logs: { create: audit },
  };
}

function prismaFor(tx: ReturnType<typeof exitTx>) {
  noCanonicalGrants(tx);
  return {
    $transaction: jest.fn((work: (t: unknown) => unknown) => work(tx)),
  };
}

/** Every audit row written in the transaction, by action. */
function auditRows(tx: ReturnType<typeof exitTx>, action: string) {
  return tx.audit_logs.create.mock.calls
    .map((call) => call[0].data)
    .filter((row) => row.action === action);
}

describe('school-scoped staff exit: audit rows and sibling grants (PROFILE-R2 item 5)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('fence audit row: exact action, resource, school scope and transition reference; no reason', async () => {
    const tx = exitTx({ siblingGrantsRemaining: 1 });
    await fenceStaffExit(
      asPrisma(prismaFor(tx)),
      asSupabase({}),
      TENANT,
      EXIT_ID,
      new Date('2026-11-12T00:00:00Z'),
    );

    const [fence] = auditRows(tx, 'employment.exit.fence');
    expect(fence).toEqual({
      tenant_id: TENANT,
      user_id: 'admin-1',
      action: 'employment.exit.fence',
      resource_type: 'hr_exit_transition',
      resource_id: EXIT_ID,
      school_id: SCHOOL,
      changes: {
        grants_fenced: 1,
        sessions: 'none',
        fencing_event_ref: expect.any(String),
        transition_ref: EXIT_ID,
        scope: 'school',
      },
      status: 'success',
    });
    expect(JSON.stringify(tx.audit_logs.create.mock.calls)).not.toContain(
      REASON,
    );
  });

  it('fence keeps the sibling-school grant: the revoke is limited to this school and nothing cascades', async () => {
    const tx = exitTx({ siblingGrantsRemaining: 1 });
    await fenceStaffExit(
      asPrisma(prismaFor(tx)),
      asSupabase({}),
      TENANT,
      EXIT_ID,
      new Date('2026-11-12T00:00:00Z'),
    );

    expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
      where: {
        user_id: 'user-1',
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL] },
      },
    });
    const revoked = tx.user_roles.deleteMany.mock.calls[0][0].where;
    expect(revoked.organization_id.in).not.toContain(SIBLING_SCHOOL);
    expect(tx.profiles.updateMany).not.toHaveBeenCalled();
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });

  it('schedule audit row: exact action, resource, school scope and transition reference; the reason stays on the transition only', async () => {
    const tx = exitTx({ siblingGrantsRemaining: 1 });
    tx.hr_exit_transitions.findFirst.mockResolvedValue(null);
    tx.hr_employments.findFirst.mockResolvedValue({
      id: 'emp-1',
      status: 'active',
      organization_id: SCHOOL,
    });
    tx.hr_exit_transitions.create.mockResolvedValue({
      id: EXIT_ID,
      employment_id: 'emp-1',
      organization_id: SCHOOL,
      effective_at: new Date('2026-11-20T00:00:00Z'),
      state: 'scheduled',
    });
    const dto: EmploymentRelationshipsExitDto = {
      intent_id: 'intent-school-1',
      effective_at: '2026-11-20T00:00:00.000Z',
      reason: REASON,
    };

    await scheduleExitIn(
      asTx(tx),
      TENANT,
      { tenantWide: false, organizationIds: [SCHOOL] },
      'emp-1',
      dto,
      'admin-1',
      new Date('2026-11-12T00:00:00Z'),
    );

    const [schedule] = auditRows(tx, 'employment.exit.schedule');
    expect(schedule).toEqual({
      tenant_id: TENANT,
      user_id: 'admin-1',
      action: 'employment.exit.schedule',
      resource_type: 'hr_exit_transition',
      resource_id: EXIT_ID,
      school_id: SCHOOL,
      changes: {
        effective_at: '2026-11-20T00:00:00.000Z',
        transition_ref: EXIT_ID,
        scope: 'school',
      },
      status: 'success',
    });
    expect(JSON.stringify(tx.audit_logs.create.mock.calls)).not.toContain(
      REASON,
    );
    expect(tx.hr_exit_transitions.create.mock.calls[0][0].data.reason).toBe(
      REASON,
    );
  });
});
