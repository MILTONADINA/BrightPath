import { insertEnrollmentWithCapacity } from './enrollment-capacity-guard';

const input = {
  student_id: 'student-1',
  class_section_id: 'section-1',
  grade_level_id: 'grade-1',
  academic_year_id: 'year-1',
  tenant_id: 'tenant-1',
};

function enrollmentHarness() {
  const rows: Array<Record<string, unknown>> = [];
  let lockTail = Promise.resolve();
  const prisma: any = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn(async (operation: (tx: any) => Promise<unknown>) => {
      let releaseStudent: (() => void) | undefined;
      const tx: any = {
        $queryRaw: jest.fn(async (query: { strings: readonly string[] }) => {
          const sql = query.strings.join(' ');
          if (sql.includes('FROM public.students')) {
            const predecessor = lockTail;
            lockTail = new Promise<void>((resolve) => {
              releaseStudent = resolve;
            });
            await predecessor;
            return [{ id: input.student_id }];
          }
          return [{ id: input.class_section_id }];
        }),
        students: {
          findMany: jest.fn().mockResolvedValue([{ id: input.student_id }]),
          findFirst: jest.fn().mockResolvedValue({
            id: input.student_id,
            current_status: 'active',
            organization_id: 'org-1',
          }),
        },
        class_sections: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: input.class_section_id,
              grade_level_id: input.grade_level_id,
              academic_year_id: input.academic_year_id,
            },
          ]),
          findFirst: jest.fn().mockResolvedValue({ capacity: null }),
        },
        grade_levels: {
          findMany: jest.fn().mockResolvedValue([{ id: input.grade_level_id }]),
        },
        academic_years: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: input.academic_year_id }]),
          findFirst: jest.fn().mockResolvedValue({
            id: input.academic_year_id,
            status: 'active',
          }),
        },
        student_enrollments: {
          findFirst: jest.fn(async ({ where }: any) =>
            rows.find(
              (row) =>
                row.tenant_id === where.tenant_id &&
                row.student_id === where.student_id &&
                row.academic_year_id === where.academic_year_id &&
                row.deleted_at === null,
            ),
          ),
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn(async ({ data }: any) => {
            const created = {
              id: `enrollment-${rows.length + 1}`,
              deleted_at: null,
              ...data,
            };
            rows.push(created);
            return created;
          }),
        },
      };
      try {
        return await operation(tx);
      } finally {
        releaseStudent?.();
      }
    }),
  };
  return { prisma, rows };
}

describe('single enrollment create arbitration (INV-CONC-001)', () => {
  const audit = {
    logAwait: jest.fn().mockResolvedValue(undefined),
  } as never;
  it('rechecks the student/year key after the shared student-row lock', async () => {
    const { prisma, rows } = enrollmentHarness();
    const [first, retry] = await Promise.all([
      insertEnrollmentWithCapacity(prisma, input, audit, null),
      insertEnrollmentWithCapacity(prisma, input, audit, null),
    ]);

    expect(first.id).toBe(retry.id);
    expect(rows).toHaveLength(1);
  });

  it('stores an offset input under its tenant calendar day', async () => {
    const { prisma, rows } = enrollmentHarness();
    await insertEnrollmentWithCapacity(
      prisma,
      {
        ...input,
        enrollment_date: '2026-08-23T00:00:00+03:00',
      },
      audit,
      null,
    );

    expect(rows[0].enrollment_date).toEqual(
      new Date('2026-08-23T00:00:00.000Z'),
    );
  });
});
