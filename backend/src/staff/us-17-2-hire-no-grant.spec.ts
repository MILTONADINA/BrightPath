import { createStaffDatabaseRows } from './staff-core-create.helper';
import { withNoAccessGranted } from './staff-mutation-contract.helper';
import { hireEffects } from '../common/graph-employment-relationships-policy-helper';

// Feature 36 FR-002: the staff seat is held/committed through the quota
// reservation helper inside the staff transaction; this spec fakes the seat
// ledger and asserts staff behaviour only.
jest.mock('../tenancy-lifecycle/quota-reservation.helper', () => ({
  ...jest.requireActual('../tenancy-lifecycle/quota-reservation.helper'),
  holdSeatsInTransaction: jest.fn().mockResolvedValue({ id: 'seat-held-1' }),
  commitHeldSeatsInTransaction: jest.fn().mockResolvedValue(undefined),
}));

/**
 * US-17.2 (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001): hire a staff member
 * without creating roles. Authority is granted only by POST /user-roles.
 */
function makeTx() {
  return {
    security_audit_events: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: { create: jest.fn().mockResolvedValue({}) },
    public_users: { create: jest.fn().mockResolvedValue({}) },
    staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) }, // FR-004 in-tx audit
    user_roles: {
      create: jest.fn(),
      createMany: jest.fn(),
      upsert: jest.fn(),
    },
  };
}

function params(tx: unknown) {
  return {
    tx: tx as never,
    createStaffDto: {
      fullName: 'Amina Okafor',
      email: 'amina@example.test',
      phone: '+234800000000',
      role: 'teacher',
      designation: 'Teacher',
      hireDate: '2026-11-01',
    } as never,
    creatorId: 'admin-1',
    tenantId: 'tenant-1',
    organizationId: 'org-1',
    userId: 'user-1',
    staffNumber: 'ST-0001',
  };
}

describe('US-17.2 hire a staff member without creating roles', () => {
  it('creates the staff record and no user_roles row of any kind', async () => {
    const tx = makeTx();

    const staff = await createStaffDatabaseRows(params(tx));

    expect(staff).toEqual({ id: 'staff-1' });
    expect(tx.staff.create).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.create).not.toHaveBeenCalled();
    expect(tx.user_roles.createMany).not.toHaveBeenCalled();
    expect(tx.user_roles.upsert).not.toHaveBeenCalled();
  });

  it('never stores the requested role on the staff row', async () => {
    const tx = makeTx();

    await createStaffDatabaseRows(params(tx));

    const data = tx.staff.create.mock.calls[0][0].data;
    expect(Object.values(data)).not.toContain('teacher');
    expect(data).not.toHaveProperty('role');
  });

  it('answers that no access was granted and names the explicit grant path', () => {
    const response = withNoAccessGranted({ id: 'staff-1' }, 'teacher');

    expect(response.access).toEqual({
      granted: false,
      grants_created: 0,
      requested_role: 'teacher',
      proposal_persisted: false,
      grant_operation: 'POST /user-roles',
    });
  });

  it('agrees with the policy helper: a hire creates no grants or sessions', () => {
    const effects = hireEffects('teacher');
    expect(effects.grantsCreated).toHaveLength(0);
    expect(effects.sessionsCreated).toHaveLength(0);
  });
});
