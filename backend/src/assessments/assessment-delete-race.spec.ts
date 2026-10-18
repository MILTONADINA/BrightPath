import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssessmentsGradesService } from './assessments-grades.service';
import { GradesAssessmentsService } from '../grades/grades-assessments.service';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('assessment delete/grade creation serialization', () => {
  const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
  const TENANT = '22222222-2222-4222-8222-222222222222';

  function statefulPrisma() {
    let assessmentExists = true;
    let assessmentLockHeld = false;
    const grades: Array<{
      assessment_id: string;
      tenant_id: string;
      marks_obtained: number;
      remarks: string;
    }> = [];
    const guardReadZero = deferred();
    const gradeCommitted = deferred();
    const lockReleased = deferred();
    const queryText = (query: Prisma.Sql | TemplateStringsArray) =>
      Array.isArray(query)
        ? query.join('')
        : (query as Prisma.Sql).strings.join('');

    const prisma: any = {
      assessments: {
        findFirst: jest.fn(async ({ where }: any) =>
          assessmentExists &&
          where.id === ASSESSMENT &&
          where.tenant_id === TENANT
            ? {
                id: ASSESSMENT,
                tenant_id: TENANT,
                class_section_id: 'class-a',
                subject_id: 'subject-a',
                status: 'draft',
              }
            : null,
        ),
        deleteMany: jest.fn(async ({ where }: any) => {
          if (!assessmentLockHeld) await gradeCommitted.promise;
          const count =
            assessmentExists &&
            where.id === ASSESSMENT &&
            where.tenant_id === TENANT
              ? 1
              : 0;
          if (count === 1) {
            assessmentExists = false;
            // Mirrors grades.assessment_id ON DELETE CASCADE.
            grades.splice(0, grades.length);
          }
          return { count };
        }),
      },
      grades: {
        count: jest.fn(async () => {
          const count = grades.length;
          guardReadZero.resolve();
          return count;
        }),
      },
      $queryRaw: jest.fn(async (query: Prisma.Sql | TemplateStringsArray) => {
        if (queryText(query).includes('FOR UPDATE')) {
          assessmentLockHeld = true;
          return assessmentExists
            ? [
                {
                  id: ASSESSMENT,
                  tenant_id: TENANT,
                  class_section_id: 'class-a',
                  subject_id: 'subject-a',
                  status: 'draft',
                },
              ]
            : [];
        }
        return [];
      }),
      $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => {
        try {
          return await callback(prisma);
        } finally {
          assessmentLockHeld = false;
          lockReleased.resolve();
        }
      }),
    };

    const concurrentGrade = async () => {
      const sawAssessment = assessmentExists;
      await guardReadZero.promise;
      if (assessmentLockHeld) await lockReleased.promise;
      if (!sawAssessment || !assessmentExists) {
        throw new Error('ASSESSMENT-DELETED-BEFORE-GRADE-WRITER-G');
      }
      const grade = {
        assessment_id: ASSESSMENT,
        tenant_id: TENANT,
        marks_obtained: 84,
        remarks: 'GRADE-WRITER-G-SAVED',
      };
      grades.push(grade);
      gradeCommitted.resolve();
      return grade;
    };

    return {
      prisma: prisma as PrismaService,
      concurrentGrade,
      assessmentExists: () => assessmentExists,
      grades,
    };
  }

  it.each(['assessments service', 'grades service'] as const)(
    '%s never cascades a grade that commits after the zero-count guard',
    async (variant) => {
      const db = statefulPrisma();
      const deleteAssessment =
        variant === 'assessments service'
          ? () =>
              new AssessmentsGradesService(db.prisma).delete(ASSESSMENT, TENANT)
          : () =>
              new GradesAssessmentsService(
                db.prisma,
                {} as never,
                {} as never,
              ).deleteAssessment(ASSESSMENT, TENANT);

      const [deleted, graded] = await Promise.allSettled([
        deleteAssessment(),
        db.concurrentGrade(),
      ]);

      expect(deleted).toMatchObject({
        status: 'fulfilled',
        value: { count: 1 },
      });
      expect(graded).toMatchObject({
        status: 'rejected',
        reason: expect.objectContaining({
          message: 'ASSESSMENT-DELETED-BEFORE-GRADE-WRITER-G',
        }),
      });
      expect(db.assessmentExists()).toBe(false);
      expect(db.grades).toHaveLength(0);
    },
  );
});
