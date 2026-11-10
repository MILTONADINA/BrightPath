import { Test, TestingModule } from '@nestjs/testing';
import { GradesReadsService } from './grades-reads.service';
import { PrismaService } from '../prisma/prisma.service';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';

// F-009: the portal Student-Details "Academics" tab and the parent
// grades-for-term view call GET /grades/student/:studentId (the dead /detailed
// alias was retired) and render assessment name/type/max_marks/due_date plus
// the assessment's term. This spec pins the enriched Prisma include so the
// route keeps satisfying that shape.
describe('GradesReadsService.findByStudent (F-009 enriched include)', () => {
  let service: GradesReadsService;
  const findMany = jest.fn();
  const count = jest.fn();

  beforeEach(async () => {
    findMany.mockReset();
    count.mockReset().mockResolvedValue(0);
    // US-52.1 / FR-002: rows and count are read in one snapshot.
    const fake: any = {
      grades: { findMany, count },
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ now: new Date('2026-11-10T07:00:00.000Z') }]),
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(fake)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesReadsService,
        { provide: PrismaService, useValue: fake },
      ],
    }).compile();
    service = module.get(GradesReadsService);
  });

  it('includes subjects and assessments{terms}, tenant-scoped and soft-delete aware', async () => {
    findMany.mockResolvedValue([]);
    await service.findByStudent('stu-1', 'tenant-1', 'term-1');

    expect(findMany).toHaveBeenCalledTimes(1);
    const arg = findMany.mock.calls[0][0];
    expect(arg.where).toMatchObject({
      student_id: 'stu-1',
      tenant_id: 'tenant-1',
      deleted_at: null,
      term_id: 'term-1',
    });
    // The enriched include the portal renders.
    expect(arg.include).toEqual({
      subjects: { select: SUBJECT_APPLIED_SELECT },
      assessments: { omit: { deleted_at: true }, include: { terms: true } },
    });
  });

  it('omits the term filter when no termId is supplied', async () => {
    findMany.mockResolvedValue([]);
    await service.findByStudent('stu-1', 'tenant-1');
    const arg = findMany.mock.calls[0][0];
    expect(arg.where.term_id).toBeUndefined();
    expect(arg.include.assessments).toEqual({
      omit: { deleted_at: true },
      include: { terms: true },
    });
  });

  it('computes assessment statistics from every cursor page, not a 500-row sample', async () => {
    const rows = Array.from({ length: 501 }, (_, index) => ({
      id: `grade-${index}`,
      marks_obtained: index === 500 ? 100 : 40,
      max_marks: 100,
    }));
    findMany.mockImplementation(
      ({
        cursor,
        skip = 0,
        take,
      }: {
        cursor?: { id: string };
        skip?: number;
        take: number;
      }) => {
        const cursorIndex = cursor
          ? rows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(rows.slice(start, start + take));
      },
    );

    const result = await service.getGradeStatistics(
      'tenant-1',
      'class-1',
      'subject-1',
      'assessment-1',
    );

    // INV-TRUTH-004 regression: the 501st row changes count/highest/average.
    expect(result).toMatchObject({ count: 501, highest: 100, average: 40.12 });
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});
