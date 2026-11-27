import { ConflictException } from '@nestjs/common';
import { commitBulkAttendance } from './attendance-mark-transaction.helper';
import { resolveAttendanceClassOrganizationFromSnapshot } from './attendance-class-ownership.helper';

jest.mock('./attendance-class-ownership.helper', () => ({
  resolveAttendanceClassOrganizationFromSnapshot: jest.fn(),
}));
jest.mock('./attendance-entries-enrollment.helper', () => ({
  validateStudentEnrollmentsForClass: jest.fn(),
}));
jest.mock('./attendance-entry-transaction.helper', () => ({
  upsertAttendanceEntriesInTransaction: jest.fn().mockResolvedValue([]),
}));

const args = {
  authorization: {
    tenantId: 'tenant-1',
    userId: 'user-1',
    authorizedRoleRows: [],
  },
  classId: 'class-1',
  organizationId: 'org-1',
  date: new Date('2026-11-10T00:00:00Z'),
  studentIds: ['learner-1'],
  status: 'present',
};

describe('commitBulkAttendance edges', () => {
  const tx = {
    attendance_records: {
      upsert: jest.fn().mockResolvedValue({
        id: 'reg-1',
        status: 'draft',
        organization_id: 'org-1',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    attendance_entries: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => Promise<unknown>) => fn(tx)),
  };

  it('conflicts when the class school changes inside the transaction', async () => {
    (
      resolveAttendanceClassOrganizationFromSnapshot as jest.Mock
    ).mockResolvedValue('other-org');
    await expect(
      commitBulkAttendance(prisma as never, args as never),
    ).rejects.toThrow('Attendance class scope changed concurrently');
  });

  it('conflicts when the register update matches no row', async () => {
    (
      resolveAttendanceClassOrganizationFromSnapshot as jest.Mock
    ).mockResolvedValue('org-1');
    await expect(
      commitBulkAttendance(prisma as never, args as never),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
