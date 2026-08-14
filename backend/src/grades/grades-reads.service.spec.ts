import { Test, TestingModule } from '@nestjs/testing';
import { GradesReadsService } from './grades-reads.service';
import { PrismaService } from '../prisma/prisma.service';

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
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesReadsService,
        { provide: PrismaService, useValue: { grades: { findMany, count } } },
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
      subjects: true,
      assessments: { include: { terms: true } },
    });
  });

  it('omits the term filter when no termId is supplied', async () => {
    findMany.mockResolvedValue([]);
    await service.findByStudent('stu-1', 'tenant-1');
    const arg = findMany.mock.calls[0][0];
    expect(arg.where.term_id).toBeUndefined();
    expect(arg.include.assessments).toEqual({ include: { terms: true } });
  });
});
