import { AuditService } from '../audit/audit.service';
import { createStaffDatabaseRows } from './staff-core-create.helper';

// Feature 36 FR-002: the staff seat is held/committed through the quota
// reservation helper inside the staff transaction; this spec fakes the seat
// ledger and asserts staff behaviour only.
jest.mock('../tenancy-lifecycle/quota-reservation.helper', () => ({
  ...jest.requireActual('../tenancy-lifecycle/quota-reservation.helper'),
  holdSeatsInTransaction: jest.fn().mockResolvedValue({ id: 'seat-held-1' }),
  commitHeldSeatsInTransaction: jest.fn().mockResolvedValue(undefined),
}));

/**
 * INV-TRUTH-040 (official-record, high). A staff row created without a supplied
 * date of birth must store null, not an invented 1990-01-01. A supplied date of
 * birth must be stored as given (positive control).
 */
function makeTx() {
  const staffCreate = jest.fn().mockResolvedValue({ id: 'staff-1' });
  const tx = {
    security_audit_events: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: { create: jest.fn().mockResolvedValue({}) },
    public_users: { create: jest.fn().mockResolvedValue({}) },
    staff: { create: staffCreate },
    // FR-004: the hire audit fact is written on the creating transaction.
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return { tx, staffCreate };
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
