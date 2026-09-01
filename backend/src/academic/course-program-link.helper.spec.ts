import { PrismaService } from '../prisma/prisma.service';
import { updateCourseWithProgramLink } from './course-program-link.helper';

/**
 * INV-CONC-004 — a write MUST delete only the child rows its request
 * addresses. Editing a course carried ONE program_id and used to
 * `deleteMany({ where: { course_id } })` — every programme's link — then
 * recreate a single row at literal year_level 1 / semester 1.
 */
describe('updateCourseWithProgramLink (INV-CONC-004)', () => {
  const tx = {
    program_courses: { createMany: jest.fn(), deleteMany: jest.fn() },
    courses: { update: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((cb: (client: unknown) => unknown) => cb(tx)),
    program_courses: tx.program_courses,
    courses: tx.courses,
  } as unknown as PrismaService;

  beforeEach(() => {
    tx.program_courses.createMany.mockReset().mockResolvedValue({ count: 1 });
    tx.program_courses.deleteMany.mockReset();
    tx.courses.update.mockReset().mockResolvedValue({ id: 'c-1' });
  });

  const run = () =>
    updateCourseWithProgramLink(prisma, {
      courseId: 'c-1',
      programId: 'prog-2',
      tenantId: 'tenant-1',
      courseData: { course_name: 'Intro to CS' },
    });

  it('NEVER deletes links the request did not name', async () => {
    await run();
    expect(tx.program_courses.deleteMany).not.toHaveBeenCalled();
  });

  it('ensures only the named link, leaving an existing one untouched', async () => {
    await run();
    expect(tx.program_courses.createMany).toHaveBeenCalledWith({
      data: [
        {
          course_id: 'c-1',
          program_id: 'prog-2',
          year_level: 1,
          semester: 1,
          tenant_id: 'tenant-1',
        },
      ],
      // The unique (program_id, course_id) index makes this a no-op when the
      // link exists, so its authored year_level/semester/is_core survive.
      skipDuplicates: true,
    });
  });

  it('applies the course update in the same transaction', async () => {
    await expect(run()).resolves.toEqual({ id: 'c-1' });
    expect(tx.courses.update).toHaveBeenCalledWith({
      where: { id: 'c-1', tenant_id: 'tenant-1' },
      data: { course_name: 'Intro to CS' },
    });
  });

  it('propagates a link failure so the course update rolls back with it', async () => {
    tx.program_courses.createMany.mockRejectedValue(
      new Error('db write failed'),
    );
    await expect(run()).rejects.toThrow('db write failed');
    expect(tx.courses.update).not.toHaveBeenCalled();
  });
});
