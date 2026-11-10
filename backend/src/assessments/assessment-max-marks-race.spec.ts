import { Prisma, type assessments } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GradesAssessmentsService } from '../grades/grades-assessments.service';
import { AssessmentsGradesService } from './assessments-grades.service';
import { assertAssessmentsAcceptGradeWrites } from '../grades/grades-assessment-write-lock.helper';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('assessment max-marks/grade-write serialization', () => {
  const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
  const TENANT = '22222222-2222-4222-8222-222222222222';

  function statefulPrisma(concurrentMark?: number) {
    const assessment = {
      id: ASSESSMENT,
      tenant_id: TENANT,
      name: 'EXAM-CAP-WRITER-A',
      type: 'exam',
      weight: 20,
      max_marks: 100,
      // FR-006: production reads the authoritative max from the exact column.
      max_marks_exact: new Prisma.Decimal(100),
      status: 'draft',
      class_section_id: null,
      subject_id: null,
      term_id: null,
      updated_at: new Date('2026-08-14T08:00:00.000Z'),
    };
    const grades: Array<{
      assessment_id: string;
      tenant_id: string;
      marks_obtained: number;
      max_marks: number;
      remarks: string;
    }> = [];
    let assessmentLockHeld = false;
    const gradeReadOldCap = deferred();
    const floorRead = deferred();
    const gradeFinished = deferred();
    const lockReleased = deferred();
    const queryText = (query: Prisma.Sql | TemplateStringsArray) =>
      Array.isArray(query)
        ? query.join('')
        : (query as Prisma.Sql).strings.join('');

    const assessmentsApi = {
      findFirst: jest.fn(async ({ where }: any) =>
        where.id === assessment.id && where.tenant_id === assessment.tenant_id
          ? { ...assessment }
          : null,
      ),
      updateManyAndReturn: jest.fn(async ({ where, data }: any) => {
        // The vulnerable check-then-act path deliberately lets grade writer G
        // commit after both writers read max=100 but before cap writer A writes.
        if (concurrentMark !== undefined && !assessmentLockHeld) {
          await gradeFinished.promise;
        }
        if (
          where.id !== assessment.id ||
          where.tenant_id !== assessment.tenant_id ||
          ['released', 'verified'].includes(assessment.status)
        ) {
          return [];
        }
        Object.assign(assessment, data);
        return [{ ...assessment }];
      }),
    };
    const prisma: any = {
      assessments: assessmentsApi,
      grades: {
        count: jest.fn(async ({ where }: any) => {
          const count = grades.filter(
            (grade) =>
              grade.assessment_id === where.assessment_id &&
              grade.tenant_id === where.tenant_id &&
              grade.marks_obtained > where.marks_obtained.gt,
          ).length;
          floorRead.resolve();
          return count;
        }),
      },
      subjects: { findFirst: jest.fn() },
      class_sections: { findFirst: jest.fn() },
      terms: { findFirst: jest.fn() },
      $queryRaw: jest.fn(async (query: Prisma.Sql | TemplateStringsArray) => {
        if (queryText(query).includes('FOR UPDATE')) {
          assessmentLockHeld = true;
          return [{ ...assessment }];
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
      if (concurrentMark === undefined) return null;
      // Writer G validates against the same old cap before writer A lowers it.
      const maxAtRead = assessment.max_marks;
      gradeReadOldCap.resolve();
      await floorRead.promise;
      // The applied-schema proof: wait for the cap writer's incompatible
      // parent-row lock, then execute the same in-transaction lock/revalidation
      // helper used by every live grade-write path. No pending trigger is
      // simulated here.
      if (assessmentLockHeld) await lockReleased.promise;
      try {
        return await prisma.$transaction(async (tx: any) => {
          const lockedMax = await assertAssessmentsAcceptGradeWrites(
            tx,
            TENANT,
            [
              {
                assessmentId: ASSESSMENT,
                marksObtained: concurrentMark,
                expectedMaxMarks: maxAtRead,
              },
            ],
          );
          const grade = {
            assessment_id: ASSESSMENT,
            tenant_id: TENANT,
            marks_obtained: concurrentMark,
            max_marks: lockedMax.get(ASSESSMENT)!,
            remarks: `GRADE-WRITER-G-${concurrentMark}`,
          };
          grades.push(grade);
          return { ...grade, max_at_initial_read: maxAtRead };
        });
      } finally {
        gradeFinished.resolve();
      }
    };

    return {
      prisma: prisma as PrismaService,
      assessment,
      grades,
      concurrentGrade,
      gradeReadOldCap,
    };
  }

  const variants = {
    assessments: (prisma: PrismaService, maxMarks: number) =>
      new AssessmentsGradesService(prisma).update(ASSESSMENT, TENANT, {
        total_marks: maxMarks,
      } as never),
    grades: (prisma: PrismaService, maxMarks: number) =>
      new GradesAssessmentsService(
        prisma,
        {} as never,
        {} as never,
      ).updateAssessment(ASSESSMENT, TENANT, {
        max_marks: maxMarks,
      } as never),
  };

  it.each(Object.entries(variants))(
    '%s cannot persist grade writer G=80 after cap writer A lowers 100 to 50',
    async (_name, lowerCap) => {
      const db = statefulPrisma(80);

      const lowering = lowerCap(db.prisma, 50);
      const gradeWrite = db.concurrentGrade();
      const [lowered, graded] = await Promise.allSettled([
        lowering,
        gradeWrite,
      ]);

      expect(lowered).toMatchObject({
        status: 'fulfilled',
        value: expect.objectContaining({ max_marks: 50 }),
      });
      expect(graded).toMatchObject({
        status: 'rejected',
        reason: expect.objectContaining({
          message: expect.stringMatching(/maximum changed concurrently/i),
        }),
      });
      expect(db.assessment).toMatchObject({
        id: ASSESSMENT,
        tenant_id: TENANT,
        max_marks: 50,
        status: 'draft',
      });
      expect(db.grades).toHaveLength(0);
    },
  );

  it.each(Object.entries(variants))(
    '%s rejects a stale in-range grade so its divisor/letter can be recomputed',
    async (_name, lowerCap) => {
      const db = statefulPrisma(40);

      const lowering = lowerCap(db.prisma, 50);
      const gradeWrite = db.concurrentGrade();
      const [lowered, graded] = await Promise.allSettled([
        lowering,
        gradeWrite,
      ]);

      expect(lowered).toMatchObject({
        status: 'fulfilled',
        value: expect.objectContaining({ max_marks: 50 }),
      });
      expect(graded).toMatchObject({
        status: 'rejected',
        reason: expect.objectContaining({
          message: expect.stringMatching(/maximum changed concurrently/i),
        }),
      });
      expect(db.assessment.max_marks).toBe(50);
      expect(db.grades).toEqual([]);
    },
  );

  it.each(Object.entries(variants))(
    '%s still applies sequential draft cap reductions with no over-range grades',
    async (_name, lowerCap) => {
      const db = statefulPrisma();

      const first = (await lowerCap(db.prisma, 80)) as assessments;
      const second = (await lowerCap(db.prisma, 50)) as assessments;

      expect(first.max_marks).toBe(80);
      expect(second.max_marks).toBe(50);
      expect(db.assessment).toMatchObject({
        status: 'draft',
        max_marks: 50,
      });
      expect(db.grades).toHaveLength(0);
    },
  );
});
