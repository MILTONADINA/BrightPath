import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherGradesService } from './teacher-grades.service';
import { TeacherGradesReadsService } from './teacher-grades-reads.service';
import type { AssessmentCaller } from '../assessments/assessment-ownership';
import { TeacherCaller } from './teacher-caller';
import {
  countClassStudents,
  findAssessmentDetail,
  findTermAssessments,
} from './teacher-assessment-reads.helper';
import { teacherAssessmentReadWhere } from './teacher-assessment-read-scope.helper';
import { assertGradeDraftsAuthorable } from '../grades/grades-write-authority.helper';
import {
  createTeacherAssessment,
  deleteTeacherAssessment,
  type TeacherAssessmentCreateInput,
} from './teacher-assessment-mutations.helper';

@Injectable()
export class TeacherAssessmentsService {
  constructor(
    private prisma: PrismaService,
    private classesService: TeacherClassesService,
    private gradesService: TeacherGradesService,
    private gradesReads: TeacherGradesReadsService,
  ) {}
  async getTeacherAssessments(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    const staff = await this.classesService.getStaffRecord(userId, tenantId);
    if (!staff) return [];
    const where = await teacherAssessmentReadWhere(
      this.prisma,
      tenantId,
      caller ?? { userId, roles: ['teacher'] },
    );
    return this.prisma.assessments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      take: 100,
    });
  }

  async createAssessment(
    data: TeacherAssessmentCreateInput,
    caller?: AssessmentCaller,
  ) {
    return createTeacherAssessment(this.prisma, data, caller);
  }

  async deleteAssessment(
    assessmentId: string,
    tenantId: string,
    caller?: AssessmentCaller,
  ) {
    return deleteTeacherAssessment(this.prisma, assessmentId, tenantId, caller);
  }

  async getAssessmentDetail(
    assessmentId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    const where = caller
      ? await teacherAssessmentReadWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    return findAssessmentDetail(this.prisma, assessmentId, where);
  }

  async getTermAssessments(tenantId: string, caller?: TeacherCaller) {
    const where = caller
      ? await teacherAssessmentReadWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    return findTermAssessments(this.prisma, where);
  }

  async getClassStudentCount(
    classId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    // Object-level auth (inside the helper): a plain teacher may only count
    // their OWN class (IDOR on roster size).
    return countClassStudents(this.prisma, classId, tenantId, caller);
  }

  getClassGrades(
    classId: string,
    subjectId: string,
    tenantId: string,
    caller?: TeacherCaller,
    termId?: string,
  ) {
    return this.gradesService.getClassGrades(
      classId,
      subjectId,
      tenantId,
      caller,
      termId,
    );
  }

  getAssessmentRoster(
    assessmentId: string,
    tenantId: string,
    caller?: TeacherCaller,
    query?: { after?: string; limit?: number },
  ) {
    return this.gradesService.getAssessmentRoster(
      assessmentId,
      tenantId,
      caller,
      query,
    );
  }
  /** A grade draft write (FR-004): BP-GRADE-DRAFT-001 in the assessment's
   *  school first, as POST /grades (grades-write-authority.helper); the
   *  teaching-assignment check in gradesService.saveGrades only narrows. */
  async saveGrades(
    assessmentId: string,
    grades: { student_id: string; marks: number; grade?: string }[],
    enteredBy: string,
    tenantId: string,
    roles?: string[],
  ) {
    await assertGradeDraftsAuthorable(this.prisma, tenantId, enteredBy, [
      assessmentId,
    ]);
    return this.gradesService.saveGrades(
      assessmentId,
      grades,
      enteredBy,
      tenantId,
      roles,
    );
  }

  getGradeStatus(classId: string, subjectId: string, tenantId: string) {
    return this.gradesService.getGradeStatus(classId, subjectId, tenantId);
  }

  getCATs(
    classId: string | undefined,
    termId: string | undefined,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.gradesReads.getCATs(classId, termId, tenantId, caller);
  }

  getAssignmentStats(userId: string, tenantId: string) {
    return this.gradesReads.getAssignmentStats(userId, tenantId);
  }
}
