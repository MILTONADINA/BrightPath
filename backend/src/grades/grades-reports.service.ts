import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesCrudService } from './grades-crud.service';
import { staffReportedGradeWhere } from './grades-learner-visibility.helper';
import { calculateWeightedAverage } from './grades-average.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import type { SubjectResult } from './grades-reports-subject-result.types';

@Injectable()
export class GradesReportsService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
  ) {}

  async generateReportCard(
    studentId: string,
    termId: string,
    tenantId: string,
  ) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        organization_id: true,
        student_enrollments: {
          where: { term_id: termId, deleted_at: null },
          take: 1,
          select: { class_sections: { select: { id: true, name: true } } },
        },
      },
    });

    if (!student)
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
        { studentId },
      );

    const term = await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
    });

    // INV-TRUTH-004: a report card is a complete term record; cursor exhaustion
    // prevents a 1000-row sample from silently dropping subjects or assessments.
    const grades = await exhaustIdCursorPages(
      (page) =>
        this.prisma.grades.findMany({
          // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
          where: {
            deleted_at: null,
            student_id: studentId,
            term_id: termId,
            tenant_id: tenantId,
            ...staffReportedGradeWhere(),
          },
          include: {
            subjects: { select: { id: true, name: true, code: true } },
            assessments: {
              select: {
                id: true,
                name: true,
                type: true,
                max_marks: true,
                weight: true,
              },
            },
          },
          ...page,
        }),
      // R121-20 / INV-TRUTH-006: both eager relations consume the ceiling.
      (row) => Number(Boolean(row.subjects)) + Number(Boolean(row.assessments)),
    );

    const subjectResults = new Map<string, SubjectResult>();

    for (const grade of grades) {
      const subjectId = grade.subject_id;
      if (!subjectId) continue;
      if (!subjectResults.has(subjectId)) {
        subjectResults.set(subjectId, {
          subject: grade.subjects?.name ?? null,
          code: grade.subjects?.code ?? null,
          assessments: [],
          totalPoints: 0,
          totalMaxMarks: 0,
          weightedGrades: [],
          assessmentWeights: new Map(),
          assessmentNames: new Map(),
        });
      }
      const entry = subjectResults.get(subjectId)!;
      entry.assessments.push({
        assessment: grade.assessments?.name || 'Unknown',
        type: grade.assessments?.type,
        marks: Number(grade.marks_obtained),
        maxMarks: Number(grade.max_marks),
      });
      entry.totalPoints += Number(grade.marks_obtained);
      entry.totalMaxMarks += Number(grade.max_marks);
      entry.weightedGrades.push({
        marks_obtained: grade.marks_obtained.toString(),
        max_marks: grade.max_marks,
        assessment_id: grade.assessment_id,
      });
      // grades-3: a null weight stays null; calculateWeightedAverage weighs an
      // all-null computation equally and refuses a mixed one.
      entry.assessmentWeights.set(
        grade.assessment_id,
        grade.assessments?.weight?.toString() ?? null,
      );
      if (grade.assessments?.name)
        entry.assessmentNames.set(grade.assessment_id, grade.assessments.name);
    }

    const gradeRanges = await this.gradesCrud.loadGradeRanges(
      tenantId,
      student.organization_id,
    );

    const calculatedSubjects = Array.from(subjectResults.values())
      .sort((a, b) => (a.subject ?? '').localeCompare(b.subject ?? ''))
      .map((subj) => {
        // A 10/10 quiz at weight 30 and 50/100 exam at weight 70 is 65%,
        // not SUM(marks)/SUM(max)=54.55%. Keep Decimal math in the canonical
        // helper and strip its internal inputs from the JSON response.
        const {
          weightedGrades,
          assessmentWeights,
          assessmentNames,
          ...publicSubject
        } = subj;
        const percentage = calculateWeightedAverage(
          weightedGrades,
          assessmentWeights,
          assessmentNames,
        );
        return {
          exactPercentage: new Prisma.Decimal(
            percentage.exactAverage.toString(),
          ),
          subject: {
            ...publicSubject,
            percentage: percentage.average,
            grade: this.gradesCrud.calculateLetterGrade(
              percentage.exactAverage,
              gradeRanges,
            ),
          },
        };
      });
    const reportCardSubjects = calculatedSubjects.map(({ subject }) => subject);
    // Decimal half-up avoids the visible 64.22 result from Number arithmetic
    // when exact subject percentages average to the midpoint 64.225.
    const overallAverage =
      calculatedSubjects.length > 0
        ? calculatedSubjects
            .reduce(
              (sum, subject) => sum.add(subject.exactPercentage),
              new Prisma.Decimal(0),
            )
            .div(calculatedSubjects.length)
            .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
            .toNumber()
        : 0;

    return {
      student,
      term,
      generatedAt: new Date(),
      subjects: reportCardSubjects,
      summary: {
        average: overallAverage,
        grade: this.gradesCrud.calculateLetterGrade(
          overallAverage,
          gradeRanges,
        ),
        subjectsCount: reportCardSubjects.length,
      },
    };
  }
}
