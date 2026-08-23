import { PrismaService } from '../prisma/prisma.service';
import { dedupeOrCreateAssessment } from './assessment-tenant-guard';
import { AssessmentsGradesService } from './assessments-grades.service';
import { GradesAssessmentsService } from '../grades/grades-assessments.service';

describe('assessment calendar-date write paths', () => {
  const tenant = '22222222-2222-4222-8222-222222222222';
  const assessment = '11111111-1111-4111-8111-111111111111';

  function prismaDouble() {
    const assessments = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => ({
        id: assessment,
        ...data,
      })),
      updateManyAndReturn: jest
        .fn()
        .mockImplementation(({ data }) => [{ id: assessment, ...data }]),
    };
    const prisma: any = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      assessments,
      grades: { count: jest.fn().mockResolvedValue(0) },
      subjects: { findFirst: jest.fn() },
      class_sections: { findFirst: jest.fn() },
      terms: { findFirst: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: assessment,
          name: 'Exam',
          max_marks: 100,
          status: 'draft',
          class_section_id: null,
          subject_id: null,
          term_id: null,
        },
      ]),
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    return { prisma: prisma as PrismaService, assessments };
  }

  it('create stores the Nairobi due day, not the prior UTC day', async () => {
    const db = prismaDouble();
    await dedupeOrCreateAssessment(db.prisma, tenant, null, {
      name: 'Exam',
      due_date: '2026-08-23T00:00:00+03:00',
    });
    expect(db.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          due_date: new Date('2026-08-23T00:00:00.000Z'),
        }),
      }),
    );
  });

  it('update carries the resolved Nairobi due day into the locked write', async () => {
    const db = prismaDouble();
    db.assessments.findFirst.mockResolvedValueOnce({
      id: assessment,
      name: 'Exam',
      max_marks: 100,
      status: 'draft',
      class_section_id: null,
      subject_id: null,
      term_id: null,
    });
    await new AssessmentsGradesService(db.prisma).update(assessment, tenant, {
      due_date: '2026-08-23T00:00:00+03:00',
    } as never);
    expect(db.assessments.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          due_date: new Date('2026-08-23T00:00:00.000Z'),
        }),
      }),
    );
  });

  it('the grades assessment twin carries the same resolved calendar day', async () => {
    const db = prismaDouble();
    db.assessments.findFirst.mockResolvedValueOnce({
      id: assessment,
      name: 'Exam',
      max_marks: 100,
      status: 'draft',
      class_section_id: null,
      subject_id: null,
      term_id: null,
    });
    await new GradesAssessmentsService(
      db.prisma,
      {} as never,
      {} as never,
    ).updateAssessment(assessment, tenant, {
      due_date: '2026-08-23T00:00:00+03:00',
    } as never);
    expect(db.assessments.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          due_date: new Date('2026-08-23T00:00:00.000Z'),
        }),
      }),
    );
  });
});
