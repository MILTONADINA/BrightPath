import { GradesTranscriptService } from './grades-transcript.service';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';

describe('GradesTranscriptService completeness', () => {
  it('INV-TRUTH-004 bounds the term lookup by every aggregated term', async () => {
    const aggregateRows = Array.from({ length: 101 }, (_, index) => ({
      term_id: `term-${index}`,
      subject_id: `subject-${index}`,
      subject_name: `Subject ${index}`,
      subject_code: `S${index}`,
      total_points: 1,
      total_max: 1,
    }));
    const allTerms = aggregateRows.map((row, index) => ({
      id: row.term_id,
      name: `Term ${index}`,
      start_date: new Date(Date.UTC(2000 + index, 0, 1)),
    }));
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }) },
      $queryRaw: jest.fn().mockResolvedValue(aggregateRows),
      terms: {
        findMany: jest
          .fn()
          .mockImplementation(({ take }: { take: number }) =>
            Promise.resolve(allTerms.slice(0, take)),
          ),
      },
    };
    const gradesCrud = {
      loadGradeRanges: jest.fn().mockResolvedValue([]),
      calculateLetterGrade: jest.fn().mockReturnValue('A'),
    };
    const service = new GradesTranscriptService(
      prisma as unknown as PrismaService,
      gradesCrud as unknown as GradesCrudService,
    );

    const result = await service.generateTranscript('student-1', 'tenant-1');

    expect(prisma.terms.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: aggregateRows.map((row) => row.term_id) },
        tenant_id: 'tenant-1',
      },
      take: 101,
    });
    expect(result.history).toHaveLength(101);
    expect(result.history.map((term) => term.termName)).toContain('Term 100');
  });
});
