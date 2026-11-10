import { AuditService } from '../audit/audit.service';
import { createStaffDatabaseRows } from './staff-core-create.helper';

jest.mock('../entitlements/tenant-seat-quota.helper', () => ({
  assertTenantSeatAvailable: jest.fn().mockResolvedValue(undefined),
}));

/**
 * INV-TRUTH-040 (official-record, high). A staff row created without a supplied
 * date of birth must store null, not an invented 1990-01-01. A supplied date of
 * birth must be stored as given (positive control).
 */
function makeTx() {
  const staffCreate = jest.fn().mockResolvedValue({ id: 'staff-1' });
  const seatCommit = jest.fn().mockResolvedValue({ count: 1 });
  const tx = {
    profiles: { upsert: jest.fn().mockResolvedValue({}) },
    public_users: { upsert: jest.fn().mockResolvedValue({}) },
    staff: { create: staffCreate },
    user_roles: { create: jest.fn().mockResolvedValue({}) },
    quota_reservations: { updateMany: seatCommit },
  };
  return { tx, staffCreate, seatCommit };
}

function makeParams(
  tx: unknown,
  dateOfBirth: string | undefined,
): Parameters<typeof createStaffDatabaseRows>[0] {
  return {
    tx: tx as never,
    auditService: { log: jest.fn() } as unknown as AuditService,
    createStaffDto: {
      fullName: 'Grace Wanjiru',
      email: 'grace@school.ke',
      phone: '+254700000000',
      role: 'teacher',
      designation: 'Teacher',
      hireDate: '2026-01-15',
      gender: 'female',
      dateOfBirth,
    } as never,
    creatorId: 'creator-1',
    tenantId: 'tenant-1',
    organizationId: 'org-1',
    userId: 'user-1',
    staffNumber: 'ST-0001',
    seatHoldId: 'hold-1',
  };
}

describe('createStaffDatabaseRows date_of_birth (INV-TRUTH-040)', () => {
  it('stores null when no date of birth is supplied', async () => {
    const { tx, staffCreate } = makeTx();

    await createStaffDatabaseRows(makeParams(tx, undefined));

    expect(staffCreate).toHaveBeenCalledTimes(1);
    expect(staffCreate.mock.calls[0][0].data.date_of_birth).toBeNull();
  });

  it('stores the supplied date of birth when one is given', async () => {
    const { tx, staffCreate } = makeTx();

    await createStaffDatabaseRows(makeParams(tx, '1985-03-14'));

    expect(staffCreate.mock.calls[0][0].data.date_of_birth).toEqual(
      new Date('1985-03-14'),
    );
  });
});

describe('createStaffDatabaseRows seat commit (feature-36 FR-002)', () => {
  it('commits the held unit to the created staff row in the same transaction', async () => {
    const { tx, seatCommit } = makeTx();

    await createStaffDatabaseRows(makeParams(tx, undefined));

    expect(seatCommit).toHaveBeenCalledWith({
      where: { id: 'hold-1', tenant_id: 'tenant-1', state: 'HELD' },
      data: { state: 'COMMITTED', outcome_ref: 'staff-1' },
    });
  });
});
