import { ForbiddenException } from '@nestjs/common';
import {
  assertCanApproveAttendanceInSchool,
  assertCanApproveAttendanceRecord,
  assertNotCreatedApproved,
} from './attendance-approval-authz.helper';

describe('approval authz edges', () => {
  it('refuses creating a register that is already approved', () => {
    expect(() => assertNotCreatedApproved('approved')).toThrow(
      'An attendance register cannot be created as approved',
    );
  });

  it('requires an identified caller before resolving the class school', async () => {
    await expect(
      assertCanApproveAttendanceInSchool(
        {} as never,
        'tenant-1',
        undefined,
        'class-1',
        'approved',
        ['principal'],
      ),
    ).rejects.toThrow('Approval requires an identified caller');
  });

  it('refuses approval when the class is not in the tenant', async () => {
    const prisma = {
      classes: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: { findMany: jest.fn() },
    };
    await expect(
      assertCanApproveAttendanceInSchool(
        prisma as never,
        'tenant-1',
        'user-1',
        'class-1',
        'approved',
        ['principal'],
      ),
    ).rejects.toThrow('Attendance class scope cannot be resolved');
  });

  it('refuses approval when the register cannot be resolved', async () => {
    const prisma = {
      attendance_records: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      assertCanApproveAttendanceRecord(
        prisma as never,
        'reg-1',
        'tenant-1',
        'user-1',
        'approved',
        ['principal'],
      ),
    ).rejects.toThrow('Attendance register cannot be resolved');
  });
});
