import { NotFoundException } from '@nestjs/common';
import { assertAttendanceClassReadable } from './attendance-read-scope.helper';
import { resolveActorRoleRows } from '../common/organization-scope.helper';

jest.mock('../common/organization-scope.helper', () => ({
  resolveActorRoleRows: jest
    .fn()
    .mockResolvedValue([{ role: 'principal', organization_id: 'org-1' }]),
  roleRowsAuthorizingCapabilities: jest.fn((rows: unknown[]) => rows),
}));

describe('assertAttendanceClassReadable', () => {
  it('refuses a class outside the caller scope like a missing class (INV-TENANCY-013)', async () => {
    const prisma = {
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      classes: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      assertAttendanceClassReadable(
        prisma as never,
        'tenant-1',
        'user-1',
        'class-1',
        ['principal'],
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(resolveActorRoleRows).toHaveBeenCalled();
  });
});
