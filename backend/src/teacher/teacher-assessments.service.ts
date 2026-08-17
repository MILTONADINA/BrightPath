import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherGradesService } from './teacher-grades.service';
import { TeacherGradesReadsService } from './teacher-grades-reads.service';
import { deleteAssessmentWithoutGrades } from '../assessments/assessment-delete-guard';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';
import { assertTeacherAssessmentRefsInTenant } from './teacher-assessment-tenant-guard';
import { resolveSectionToClass } from '../assessments/assessment-tenant-guard';
import { assertCallerOwnsClass } from './teacher-class-ownership';
import { TeacherCaller } from './teacher-caller';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

@Injectable()
export class TeacherAssessmentsService {
  constructor(
    private prisma: PrismaService,
    private classesService: TeacherClassesService,
    private gradesService: TeacherGradesService,
    private gradesReads: TeacherGradesReadsService,
  ) {}
  async getTeacherAssessments(userId: string, tenantId: string) {
    const staff = await this.classesService.getStaffRecord(userId, tenantId);
    if (!staff) return [];
    return this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      take: 100,
    });
  }

  async createAssessment(
    data: {
      title: string;
      type: string;
      class_id: string;
      subject_id: string;
      date?: string;
      max_marks?: number;
      tenant_id: string;
      term_id?: string;
    },
    caller?: AssessmentCaller,
  ) {
    // R12-04: client FKs must be in the caller's tenant before write (Prisma bypasses RLS; else PII leaks via include joins).
    await assertTeacherAssessmentRefsInTenant(this.prisma, data.tenant_id, {
      subject_id: data.subject_id,
      class_section_id: data.class_id,
      term_id: data.term_id,
    });
    // Object-level auth: a teacher may only create for a pair they teach.
    await assertCallerCanMutateAssessment(
      this.prisma,
      { class_section_id: data.class_id, subject_id: data.subject_id },
      data.tenant_id,
      caller,
    );
    // FK resolve: assessments.class_section_id points at classes.id; portal sends a class_sections.id (else P2003).
    const classSectionId = await resolveSectionToClass(
      this.prisma,
      data.class_id,
      data.tenant_id,
    );
    return this.prisma.assessments.create({
      data: {
        name: data.title,
        type: data.type,
        class_section_id: classSectionId,
        subject_id: data.subject_id,
        due_date: data.date ? new Date(data.date) : null,
        max_marks: data.max_marks ?? 100,
        tenant_id: data.tenant_id,
        term_id: data.term_id,
      },
    });
  }

  async deleteAssessment(
    assessmentId: string,
    tenantId: string,
    caller?: AssessmentCaller,
  ) {
    // Object-level auth (R88): a teacher may only delete for a pair they teach.
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { class_section_id: true, subject_id: true },
    });
    if (!assessment) throw new NotFoundException('Assessment not found');
    await assertCallerCanMutateAssessment(
      this.prisma,
      assessment,
      tenantId,
      caller,
    );
    // F-003: a grade committed between an unlocked count and the delete is
    // cascade-erased (grades.assessment_id is onDelete: Cascade) and BOTH
    // requests report success. The shared guard locks the row across both.
    return deleteAssessmentWithoutGrades(
      this.prisma,
      assessmentId,
      tenantId,
      () => new NotFoundException('Assessment not found'),
    );
  }

  async getAssessmentDetail(assessmentId: string, tenantId: string) {
    return this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
    });
  }

  async getTermAssessments(tenantId: string) {
    return this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, term_id: true, name: true, type: true },
      take: 100,
    });
  }

  async getClassStudentCount(
    classId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    // Object-level auth: a plain teacher may only count their OWN class (IDOR).
    await assertCallerOwnsClass(this.prisma, classId, tenantId, caller);
    return this.prisma.student_enrollments.count({
      where: {
        deleted_at: null,
        class_section_id: classId,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
    });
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
  saveGrades(
    assessmentId: string,
    grades: { student_id: string; marks: number; grade?: string }[],
    enteredBy: string,
    tenantId: string,
    roles?: string[],
  ) {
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

  getCATs(classId: string | undefined, termId: string | undefined, t: string) {
    return this.gradesReads.getCATs(classId, termId, t);
  }

  getAssignmentStats(userId: string, tenantId: string) {
    return this.gradesReads.getAssignmentStats(userId, tenantId);
  }
}
