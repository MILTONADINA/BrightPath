import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherGradesService } from './teacher-grades.service';
import { TeacherGradesReadsService } from './teacher-grades-reads.service';
import { assertAssessmentHasNoGrades } from '../assessments/assessment-delete-guard';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';
import { assertTeacherAssessmentRefsInTenant } from './teacher-assessment-tenant-guard';
import { assertCallerOwnsClass } from './teacher-class-ownership';
import { TeacherCaller } from './teacher-caller';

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
    // R12-04: the body's class_id/subject_id/term_id FKs must belong to the
    // caller's tenant before they are written. tenant_id is stamped from
    // req.tenantId (JWT-derived, server-authoritative) by the controller, but
    // the FKs are client-supplied; the Prisma DB role bypasses RLS, so an
    // unchecked FK could attach this row to a foreign tenant's class section /
    // subject / term and leak that tenant's PII through the later
    // include:{classes,subjects} read joins. Throws AUTH_TENANT_MISMATCH (403).
    await assertTeacherAssessmentRefsInTenant(this.prisma, data.tenant_id, {
      subject_id: data.subject_id,
      class_section_id: data.class_id,
      term_id: data.term_id,
    });
    // Object-level auth (parity with delete + grade-entry siblings): the @Roles
    // gate lets any teacher hit this; a plain teacher may only create an
    // assessment for a (class_section, subject) pair they teach. Privileged
    // roles bypass inside the helper.
    await assertCallerCanMutateAssessment(
      this.prisma,
      { class_section_id: data.class_id, subject_id: data.subject_id },
      data.tenant_id,
      caller,
    );
    return this.prisma.assessments.create({
      data: {
        name: data.title,
        type: data.type,
        class_section_id: data.class_id,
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
    // Object-level auth (R88 parity with updateAssessment): the @Roles gate lets
    // any teacher hit this; a plain teacher may only delete an assessment for a
    // (class_section, subject) pair they teach. Privileged roles bypass inside.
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
    // F-003: block the cascade that would destroy grades (incl. tombstones).
    await assertAssessmentHasNoGrades(this.prisma, assessmentId, tenantId);
    return this.prisma.assessments.deleteMany({
      where: { id: assessmentId, tenant_id: tenantId },
    });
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
        status: 'enrolled',
      },
    });
  }

  // ── Delegated to TeacherGradesService ──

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

  getAssessmentRoster(assessmentId: string, tenantId: string) {
    return this.gradesService.getAssessmentRoster(assessmentId, tenantId);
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
