import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityFacultyService } from './university-faculty.service';
import { universityTestContext } from './university-test-context.spec-helper';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/**
 * F1125 — DELETE /university/faculties/:id read the department list and deleted
 * in two separate statements. academic_departments.faculty_id is ON DELETE
 * CASCADE (baseline.sql:10746), so a department committed between the two was
 * uncounted and then cascade-erased while BOTH requests reported success.
 */
describe('faculty delete / department creation serialization', () => {
  const FACULTY = '33333333-3333-4333-8333-333333333333';
  const TENANT = '44444444-4444-4444-8444-444444444444';
  const CONTEXT = universityTestContext(TENANT);
  // Tagged so a department resurrected from any other source cannot pass for it.
  const DEPT_NAME = 'DEPT-WRITER-D-SAVED';

  function statefulPrisma(
    seedDepartments: Array<{ id: string; name: string }> = [],
  ) {
    let facultyExists = true;
    let facultyLockHeld = false;
    // Only the contended scenarios start a concurrent writer; the uncontended
    // tests must not block waiting for a commit that never happens.
    let writerStarted = false;
    const departments = [...seedDepartments];
    const guardRead = deferred();
    const departmentCommitted = deferred();
    const lockReleased = deferred();
    const queryText = (query: Prisma.Sql | TemplateStringsArray) =>
      Array.isArray(query)
        ? query.join('')
        : (query as Prisma.Sql).strings.join('');

    const prisma: Record<string, unknown> = {
      // Feature 62 FR-015: the caller's operational leaves are resolved
      // first; only the TENANT under test owns one.
      organizations: {
        findMany: jest.fn(
          async ({ where }: { where: { tenant_id: string } }) =>
            where.tenant_id === TENANT ? [{ id: 'leaf-1' }] : [],
        ),
      },
      faculties: {
        // Only the PRE-FIX shape calls this (findFirst + include). Kept so the
        // mutation test can revert the fix and still run against this database.
        findFirst: jest.fn(
          async ({
            where,
            include,
          }: {
            where: Record<string, unknown>;
            include?: unknown;
          }) => {
            const row =
              facultyExists &&
              where.id === FACULTY &&
              where.tenant_id === TENANT
                ? { id: FACULTY, academic_departments: departments.slice(0, 1) }
                : null;
            // Only the PRE-FIX guard (findFirst + include) is the empty-faculty
            // guard read; the feature-62 leaf-scoped existence check
            // (select: { id }) runs before the lock and guards nothing.
            if (include) guardRead.resolve();
            return row;
          },
        ),
        deleteMany: jest.fn(
          async ({ where }: { where: Record<string, string> }) => {
            // Without the lock the delete lands after the concurrent insert
            // commits — exactly the window the finding describes.
            if (!facultyLockHeld && writerStarted) {
              await departmentCommitted.promise;
            }
            const count =
              facultyExists &&
              where.id === FACULTY &&
              where.tenant_id === TENANT
                ? 1
                : 0;
            if (count === 1) {
              facultyExists = false;
              // Mirrors academic_departments.faculty_id ON DELETE CASCADE.
              departments.splice(0, departments.length);
            }
            return { count };
          },
        ),
      },
      academic_departments: {
        findFirst: jest.fn(async () => {
          const row = departments[0] ?? null;
          guardRead.resolve();
          return row;
        }),
      },
      $queryRaw: jest.fn(async (query: Prisma.Sql | TemplateStringsArray) => {
        if (queryText(query).includes('FOR UPDATE')) {
          facultyLockHeld = true;
          // The lock is tenant-scoped: another tenant's SELECT matches no row.
          const values = Array.isArray(query)
            ? []
            : (query as Prisma.Sql).values;
          const scoped =
            values.includes(FACULTY) && values.includes(TENANT as never);
          return facultyExists && scoped ? [{ id: FACULTY }] : [];
        }
        return [];
      }),
      $transaction: jest.fn(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          try {
            return await callback(prisma);
          } finally {
            facultyLockHeld = false;
            lockReleased.resolve();
          }
        },
      ),
    };

    // A second ADMIN creating a department under the same faculty. PostgreSQL
    // takes a key-share lock on the FK target for the insert, so once the
    // deleter holds FOR UPDATE this writer cannot commit until the delete does.
    const concurrentDepartment = async () => {
      writerStarted = true;
      const sawFaculty = facultyExists;
      await guardRead.promise;
      if (facultyLockHeld) await lockReleased.promise;
      if (!sawFaculty || !facultyExists) {
        throw new Error('FACULTY-DELETED-BEFORE-DEPT-WRITER-D');
      }
      const department = { id: 'dept-race', name: DEPT_NAME };
      departments.push(department);
      departmentCommitted.resolve();
      return department;
    };

    return {
      service: new UniversityFacultyService(prisma as unknown as PrismaService),
      concurrentDepartment,
      facultyExists: () => facultyExists,
      departments,
    };
  }

  it('never cascades a department that commits after the empty-faculty guard', async () => {
    const db = statefulPrisma();

    const [deleted, created] = await Promise.allSettled([
      db.service.deleteFaculty(CONTEXT, FACULTY),
      db.concurrentDepartment(),
    ]);

    // The department writer must NOT be told its write succeeded while the
    // cascade erases it. Exactly one of the two operations may win.
    expect(created).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({
        message: 'FACULTY-DELETED-BEFORE-DEPT-WRITER-D',
      }),
    });
    expect(deleted).toMatchObject({
      status: 'fulfilled',
      value: { success: true, message: 'Faculty deleted successfully' },
    });
    expect(db.facultyExists()).toBe(false);
    expect(db.departments).toHaveLength(0);
  });

  it('preserves the faculty and reports Conflict when a department already exists', async () => {
    const db = statefulPrisma([{ id: 'dept-1', name: 'Existing Department' }]);

    await expect(db.service.deleteFaculty(CONTEXT, FACULTY)).rejects.toThrow(
      ConflictException,
    );
    expect(db.facultyExists()).toBe(true);
    expect(db.departments).toHaveLength(1);
    expect(db.departments[0].name).toBe('Existing Department');
  });

  it('deletes an empty faculty on the uncontended happy path', async () => {
    const db = statefulPrisma();

    const result = await db.service.deleteFaculty(CONTEXT, FACULTY);

    expect(result).toEqual({
      success: true,
      message: 'Faculty deleted successfully',
    });
    expect(db.facultyExists()).toBe(false);
  });

  it('404s for a faculty in another tenant instead of reporting a no-op success', async () => {
    const db = statefulPrisma();

    await expect(
      db.service.deleteFaculty(
        universityTestContext('55555555-5555-4555-8555-555555555555'),
        FACULTY,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(db.facultyExists()).toBe(true);
  });
});
