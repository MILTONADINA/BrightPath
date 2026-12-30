import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { updateCourseWithProgramLink } from './course-program-link.helper';

describe('INV-CONC-004 course curriculum preservation', () => {
  async function exercise(programId: string) {
    const rows = [
      {
        course_id: 'course',
        program_id: 'first',
        tenant_id: 'tenant',
        year_level: 4,
        semester: 2,
        is_core: false,
      },
      {
        course_id: 'course',
        program_id: 'second',
        tenant_id: 'tenant',
        year_level: 3,
        semester: 2,
        is_core: true,
      },
    ];
    const original = rows.map((row) => ({ ...row }));
    const tx = {
      program_courses: {
        deleteMany: jest.fn(async () => {
          rows.splice(0);
          return { count: original.length };
        }),
        createMany: jest.fn(
          async (input: {
            data: Array<{
              course_id: string;
              program_id: string;
              tenant_id: string;
              year_level: number;
              semester: number;
            }>;
            skipDuplicates?: boolean;
          }) => {
            for (const row of input.data) {
              const exists = rows.some(
                (entry) =>
                  entry.course_id === row.course_id &&
                  entry.program_id === row.program_id,
              );
              if (exists && !input.skipDuplicates)
                throw new Error('unique curriculum link');
              if (!exists) rows.push({ ...row, is_core: true });
            }
            return { count: rows.length - original.length };
          },
        ),
      },
      courses: {
        update: jest.fn(async () => ({ id: 'course', course_name: 'Renamed' })),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: PrismaService,
          useValue: {
            $transaction: async (
              action: (client: typeof tx) => Promise<unknown>,
            ) => action(tx),
          },
        },
      ],
    }).compile();
    try {
      await updateCourseWithProgramLink(module.get(PrismaService), {
        courseId: 'course',
        programId,
        tenantId: 'tenant',
        courseData: { course_name: 'Renamed' },
      });
      expect(
        rows.filter((row) =>
          original.some((entry) => entry.program_id === row.program_id),
        ),
      ).toEqual(original);
      expect(tx.program_courses.deleteMany).not.toHaveBeenCalled();
      expect(tx.courses.update).toHaveBeenCalledWith({
        where: { id: 'course', tenant_id: 'tenant' },
        data: { course_name: 'Renamed' },
      });
      return rows;
    } finally {
      await module.close();
    }
  }

  it('preserves every authored attribute when the addressed link already exists', async () => {
    expect(await exercise('first')).toHaveLength(2);
  });

  it('adds only the addressed link without erasing other programme placements', async () => {
    const rows = await exercise('third');
    expect(rows).toHaveLength(3);
    expect(rows[2]).toEqual({
      course_id: 'course',
      program_id: 'third',
      tenant_id: 'tenant',
      year_level: 1,
      semester: 1,
      is_core: true,
    });
  });
});
