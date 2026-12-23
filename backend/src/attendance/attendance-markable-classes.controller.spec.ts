import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { AttendanceMarkableClassesController } from './attendance-markable-classes.controller';

describe('AttendanceMarkableClassesController', () => {
  const markable = { findPage: jest.fn() };
  const controller = new AttendanceMarkableClassesController(markable as never);
  const grants = [{ organizationId: 'school-a', role: 'teacher' }];

  beforeEach(() => jest.clearAllMocks());

  it('passes only authenticated identity, the guard grants and validated pagination', async () => {
    const page = {
      pagination: 'LIVE_KEYSET',
      paging_mode: 'LIVE_KEYSET',
      data: [{ id: 'class-a' }],
      meta: { limit: 25, hasMore: false, nextCursor: null },
    };
    markable.findPage.mockResolvedValue(page);

    await expect(
      controller.findMarkableClasses(
        {
          user: { sub: 'teacher-a', tenant_id: 'tenant-a' },
          schoolCapabilityGrants: grants,
        } as never,
        { limit: 25 },
      ),
    ).resolves.toEqual(page);
    expect(markable.findPage).toHaveBeenCalledWith(
      'teacher-a',
      'tenant-a',
      grants,
      25,
      undefined,
    );
  });

  it('is decided by the attendance commit capability, not by a role list', () => {
    const handler =
      AttendanceMarkableClassesController.prototype.findMarkableClasses;
    expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handler)).toEqual([
      'BP-ATTENDANCE-COMMIT-001',
    ]);
    expect(Reflect.getMetadata('roles', handler)).toBeUndefined();
  });
});

describe('AttendanceMarkableClassesController missing actor', () => {
  it('refuses with 401 when the request has no actor sub', async () => {
    const markable = { findPage: jest.fn() };
    const controller = new AttendanceMarkableClassesController(
      markable as never,
    );
    await expect(
      (async () =>
        controller.findMarkableClasses(
          { user: { tenant_id: 'tenant-a' } } as never,
          { limit: 10 },
        ))(),
    ).rejects.toThrow();
    expect(markable.findPage).not.toHaveBeenCalled();
  });
});
