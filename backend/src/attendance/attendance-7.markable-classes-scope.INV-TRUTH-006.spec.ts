import { ForbiddenException } from '@nestjs/common';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { ATTENDANCE_CAPTURE_NOT_GRANTED } from './attendance-capture-grant.helper';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { LIST_CURSOR_PATTERN } from '../common/bound-list-cursor.helper';

// Cursors are MAC-protected under the LIST_CURSOR purpose key (test-only root, built at run time).
const savedRoot = process.env.ENCRYPTION_KEY;
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'synthetic-cursor-key-'.padEnd(32, 'x');
  resetPurposeKeysForTest();
});
afterAll(() => {
  if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = savedRoot;
  resetPurposeKeysForTest();
});

/**
 * attendance-7 (INV-TRUTH-006): the markable-classes feed used to walk every
 * class of the tenant for any caller. It now predicates the tenant, the
 * schools where the caller holds the attendance-capture grant (read from the
 * live grant store) and the current academic year, and answers a cursor page.
 */
describe('attendance-7: markable-classes feed is scoped, never tenant-wide', () => {
  function build(
    holders: Parameters<typeof captureGrantStore>[0],
    classes: Array<{ id: string }>,
  ) {
    const prisma = {
      ...captureGrantStore(holders),
      classes: {
        findMany: jest.fn(
          (args: { where: { id?: { gt?: string } }; take: number }) =>
            Promise.resolve(
              classes
                .filter((c) => !args.where.id?.gt || c.id > args.where.id.gt)
                .slice(0, args.take),
            ),
        ),
        findFirst: jest.fn().mockResolvedValue({
          class_teacher_id: 'staff-a',
          organization_id: 'school-a',
        }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'teacher', organization_id: 'school-a' },
          ]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-a' }) },
      class_sections: { findMany: jest.fn().mockResolvedValue([]) },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    return {
      prisma,
      service: new AttendanceMarkableClassesService(prisma as never),
    };
  }

  it('refuses a caller with no capture grant before any class is read, whether or not classes exist', async () => {
    for (const classes of [[], [{ id: 'c-1' }]]) {
      const { prisma, service } = build([], classes);
      const error = await service
        .findPage('teacher-a', 'tenant-a', ['teacher'], 1, 100)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).message).toBe(
        ATTENDANCE_CAPTURE_NOT_GRANTED,
      );
      expect(prisma.classes.findMany).not.toHaveBeenCalled();
    }
  });

  it('predicates tenant, granted schools and the current academic year', async () => {
    const { prisma, service } = build(
      [{ organizationId: 'school-a' }, { organizationId: 'school-c' }],
      [{ id: 'c-1' }],
    );
    await service.findPage('teacher-a', 'tenant-a', ['teacher'], 1, 100);
    const where = prisma.classes.findMany.mock.calls[0][0].where as Record<
      string,
      unknown
    >;
    expect(where.tenant_id).toBe('tenant-a');
    expect(where.organization_id).toEqual({ in: ['school-a', 'school-c'] });
    expect(where.academic_years).toEqual({
      tenant_id: 'tenant-a',
      is_current: true,
    });
  });

  it('answers a cursor page: a caller that ignores the cursor gets page one and a truthful more-exist signal', async () => {
    const classes = Array.from({ length: 5 }, (_, i) => ({ id: `c-${i}` }));
    const { service } = build([{ organizationId: 'school-a' }], classes);

    const first = await service.findPage(
      'teacher-a',
      'tenant-a',
      ['teacher'],
      1,
      2,
    );
    expect(first.data).toEqual([{ id: 'c-0' }, { id: 'c-1' }]);
    expect(first.meta).toEqual({
      page: 1,
      limit: 2,
      hasMore: true,
      nextCursor: expect.stringMatching(LIST_CURSOR_PATTERN),
    });

    const second = await service.findPage(
      'teacher-a',
      'tenant-a',
      ['teacher'],
      1,
      2,
      first.meta.nextCursor ?? undefined,
    );
    expect(second.data).toEqual([{ id: 'c-2' }, { id: 'c-3' }]);
    expect(second.meta.nextCursor).toMatch(LIST_CURSOR_PATTERN);

    const last = await service.findPage(
      'teacher-a',
      'tenant-a',
      ['teacher'],
      1,
      2,
      second.meta.nextCursor ?? undefined,
    );
    expect(last.data).toEqual([{ id: 'c-4' }]);
    expect(last.meta).toEqual({
      page: 1,
      limit: 2,
      hasMore: false,
      nextCursor: null,
    });
  });
});
