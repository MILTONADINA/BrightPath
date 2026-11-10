import { insertEnrollmentWithCapacity } from './enrollment-capacity-guard';

describe('enrollment create versus student deletion', () => {
  it('prevents delete-commit between the live guard and enrollment insert', async () => {
    let studentDeleted = false;
    const enrollments: Array<{ student_id: string; deleted_at: Date | null }> =
      [];
    let rowLocked = false;
    let releaseRow!: () => void;
    let rowReleased = Promise.resolve();
    const acquireRow = async () => {
      if (rowLocked) await rowReleased;
      rowLocked = true;
      rowReleased = new Promise<void>((resolve) => {
        releaseRow = () => {
          rowLocked = false;
          resolve();
        };
      });
    };
    let guarded!: () => void;
    const guardReached = new Promise<void>((resolve) => (guarded = resolve));
    let continueInsert!: () => void;
    const insertGate = new Promise<void>(
      (resolve) => (continueInsert = resolve),
    );
    const queryRaw = jest.fn(async (query: { strings: readonly string[] }) => {
      const sql = query.strings.join(' ');
      if (sql.includes('FROM public.students')) {
        await acquireRow();
        return studentDeleted ? [] : [{ id: 'student-race' }];
      }
      return [{ id: 'section-race' }];
    });
    const tx: any = {
      $queryRaw: queryRaw,
      students: {
        findMany: jest
          .fn()
          .mockImplementation(() =>
            Promise.resolve(studentDeleted ? [] : [{ id: 'student-race' }]),
          ),
        findFirst: jest.fn().mockImplementation(() =>
          Promise.resolve(
            studentDeleted
              ? null
              : {
                  id: 'student-race',
                  current_status: 'active',
                  organization_id: 'org-1',
                },
          ),
        ),
      },
      class_sections: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'section-race',
            grade_level_id: 'grade-race',
            academic_year_id: 'year-race',
          },
        ]),
        findFirst: jest.fn().mockResolvedValue({ capacity: 40 }),
      },
      grade_levels: {
        findMany: jest.fn().mockResolvedValue([{ id: 'grade-race' }]),
      },
      academic_years: {
        findMany: jest.fn().mockResolvedValue([{ id: 'year-race' }]),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'year-race', status: 'active' }),
      },
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn(async () => {
          guarded();
          await insertGate;
          return 0;
        }),
        create: jest.fn(async ({ data }: any) => {
          const row = { ...data, deleted_at: null };
          enrollments.push(row);
          return { id: 'enrollment-race', ...row };
        }),
      },
    };
    const prisma: any = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $transaction: jest.fn(
        async (callback: (client: typeof tx) => unknown) => {
          try {
            return await callback(tx);
          } finally {
            if (rowLocked) releaseRow();
          }
        },
      ),
    };
    const audit = {
      logAwait: jest.fn().mockResolvedValue(undefined),
    } as never;
    const create = insertEnrollmentWithCapacity(
      prisma,
      {
        student_id: 'student-race',
        class_section_id: 'section-race',
        grade_level_id: 'grade-race',
        academic_year_id: 'year-race',
        tenant_id: 'tenant-race',
      },
      audit,
      null,
    );
    await guardReached;
    const deletion = (async () => {
      await acquireRow();
      studentDeleted = true;
      for (const row of enrollments) row.deleted_at = new Date();
      releaseRow();
      return 'delete-committed';
    })();
    const interleaving = await Promise.race([
      deletion,
      new Promise<'delete-blocked'>((resolve) =>
        setImmediate(() => resolve('delete-blocked')),
      ),
    ]);
    continueInsert();
    await Promise.all([create, deletion]);

    expect(interleaving).toBe('delete-blocked');
    expect(enrollments).toHaveLength(1);
    expect(enrollments.filter((row) => row.deleted_at === null)).toHaveLength(
      0,
    );
    const lockSql = queryRaw.mock.calls.map((call) =>
      call[0].strings.join(' '),
    );
    expect(lockSql).toHaveLength(2);
    expect(lockSql.every((sql) => sql.includes('FOR UPDATE'))).toBe(true);
  });

  it('preserves a normal live-student enrollment', async () => {
    const created = { id: 'enrollment-live' };
    const tx: any = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'student-live' }])
        .mockResolvedValueOnce([{ id: 'section-live' }]),
      students: {
        findMany: jest.fn().mockResolvedValue([{ id: 'student-live' }]),
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-live',
          current_status: 'active',
          organization_id: 'org-1',
        }),
      },
      class_sections: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'section-live',
            grade_level_id: 'grade-live',
            academic_year_id: 'year-live',
          },
        ]),
        findFirst: jest.fn().mockResolvedValue({ capacity: null }),
      },
      grade_levels: {
        findMany: jest.fn().mockResolvedValue([{ id: 'grade-live' }]),
      },
      academic_years: {
        findMany: jest.fn().mockResolvedValue([{ id: 'year-live' }]),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'year-live', status: 'active' }),
      },
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn(),
        create: jest.fn().mockResolvedValue(created),
      },
    };
    const prisma: any = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    };

    await expect(
      insertEnrollmentWithCapacity(
        prisma,
        {
          student_id: 'student-live',
          class_section_id: 'section-live',
          grade_level_id: 'grade-live',
          academic_year_id: 'year-live',
          tenant_id: 'tenant-live',
        },
        { logAwait: jest.fn().mockResolvedValue(undefined) } as never,
        null,
      ),
    ).resolves.toEqual(created);
    expect(tx.student_enrollments.create).toHaveBeenCalledTimes(1);
  });
});
