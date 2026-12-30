import { ROLES_KEY } from '../auth/roles.decorator';
import { AttendanceMarkableClassesController } from './attendance-markable-classes.controller';

describe('AttendanceMarkableClassesController', () => {
  const markable = { findPage: jest.fn() };
  const controller = new AttendanceMarkableClassesController(markable as never);

  beforeEach(() => jest.clearAllMocks());

  it('passes only authenticated identity and validated pagination', async () => {
    markable.findPage.mockResolvedValue({
      data: [{ id: 'class-a' }],
      meta: { page: 2, limit: 25, hasMore: false, nextCursor: null },
    });

    await expect(
      controller.findMarkableClasses(
        {
          user: { sub: 'teacher-a', tenant_id: 'tenant-a' },
          authorizedRoles: ['teacher'],
        },
        { page: 2, limit: 25 },
      ),
    ).resolves.toEqual({
      success: true,
      data: [{ id: 'class-a' }],
      meta: { page: 2, limit: 25, hasMore: false, nextCursor: null },
    });
    expect(markable.findPage).toHaveBeenCalledWith(
      'teacher-a',
      'tenant-a',
      ['teacher'],
      2,
      25,
      undefined,
    );
  });

  it('is protected by the attendance write audience', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      AttendanceMarkableClassesController.prototype.findMarkableClasses,
    );
    expect(roles).toEqual(
      expect.arrayContaining(['admin', 'principal', 'teacher']),
    );
    expect(roles).not.toContain('student');
  });
});

describe('AttendanceMarkableClassesController missing actor', () => {
  it('refuses with 401 when the request has no actor sub', async () => {
    const markable = { findPage: jest.fn() };
    const controller = new AttendanceMarkableClassesController(
      markable as never,
    );
    await expect(
      controller.findMarkableClasses(
        { user: { tenant_id: 'tenant-a' } } as never,
        { page: 1, limit: 10 },
      ),
    ).rejects.toThrow();
    expect(markable.findPage).not.toHaveBeenCalled();
  });
});
