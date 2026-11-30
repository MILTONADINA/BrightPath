import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { resolveAttendanceClassOrganizationFromSnapshot } from './attendance-class-ownership.helper';

jest.mock('./attendance-class-ownership.helper', () => ({
  resolveAttendanceClassOrganizationFromSnapshot: jest.fn(),
}));
jest.mock('./attendance-capture-grant.helper', () => ({
  requireAttendanceCaptureGrants: jest
    .fn()
    .mockResolvedValue([{ organizationId: 'school-1', role: 'teacher' }]),
}));
jest.mock('../common/organization-scope.helper', () => ({
  resolveActorRoleRows: jest.fn().mockResolvedValue([]),
}));

describe('AttendanceMarkableClassesService', () => {
  it('rethrows an authorization failure that is not a scope refusal', async () => {
    (
      resolveAttendanceClassOrganizationFromSnapshot as jest.Mock
    ).mockRejectedValue(new Error('db down'));
    const prisma = {
      classes: { findMany: jest.fn().mockResolvedValue([{ id: 'class-1' }]) },
    };
    const service = new AttendanceMarkableClassesService(prisma as never);
    await expect(
      service.findPage('user-1', 'tenant-1', [], 1, 20),
    ).rejects.toThrow('db down');
  });
});
