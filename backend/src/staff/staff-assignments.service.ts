import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class StaffAssignmentsService {
  constructor(private prisma: PrismaService) {}

  async assignSubject(data: {
    staffId: string;
    subjectId: string;
    classId: string;
    academicYearId: string;
    isClassTeacher?: boolean;
    tenantId: string;
  }) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: data.staffId, tenant_id: data.tenantId, deleted_at: null },
      select: { user_id: true },
    });

    if (!staff) {
      throw new NotFoundException('Staff not found');
    }

    // R10-07: assignSubject previously validated only staffId. The Prisma DB
    // role bypasses RLS, so the client-supplied subjectId/classId/academicYearId
    // FKs only need to exist in SOME tenant — an admin of tenant A could
    // otherwise attach tenant B's subject/class to their own staff and the later
    // getAssignments include:{subjects,classes} join would leak that tenant's
    // PII. Confirm every referenced FK belongs to the caller's tenant before the
    // write (404 on miss), mirroring assessment-tenant-guard.
    await this.assertRefsInTenant(data);

    // Idempotency: a double-submit must not create a duplicate teaching
    // assignment. Dedup on the natural key (tenant + teacher + subject + class +
    // academic year); return the prior row instead of a second one.
    const existing = await this.prisma.subject_assignments.findFirst({
      where: {
        tenant_id: data.tenantId,
        teacher_user_id: staff.user_id,
        subject_id: data.subjectId,
        class_id: data.classId,
        academic_year_id: data.academicYearId,
      },
    });

    // Persist the primary/class-teacher designation instead of dropping it.
    // classes.class_teacher_id FKs staff.id; assertRefsInTenant already proved
    // the class belongs to the caller, so a tenant-scoped updateMany is safe.
    // Only set on true — unchecking here must not evict another class teacher.
    const setClassTeacher = () =>
      this.prisma.classes.updateMany({
        where: { id: data.classId, tenant_id: data.tenantId },
        data: { class_teacher_id: data.staffId },
      });

    if (existing) {
      if (data.isClassTeacher) await setClassTeacher();
      return existing;
    }

    const createAssignment = () =>
      this.prisma.subject_assignments.create({
        data: {
          teacher_user_id: staff.user_id,
          subject_id: data.subjectId,
          class_id: data.classId,
          academic_year_id: data.academicYearId,
          tenant_id: data.tenantId,
        },
      });
    if (!data.isClassTeacher) return createAssignment();

    // Atomic: a failed assignment create must roll back the class-teacher
    // reassignment, or the prior class teacher is displaced with no
    // assignment row left behind to explain the takeover.
    const [, created] = await this.prisma.$transaction([
      setClassTeacher(),
      createAssignment(),
    ]);
    return created;
  }

  // R10-07: FK-tenant guard for the client-supplied subject/class/academic-year
  // ids written by assignSubject. Each must belong to the caller's tenant.
  private async assertRefsInTenant(data: {
    subjectId: string;
    classId: string;
    academicYearId: string;
    tenantId: string;
  }) {
    const [subject, klass, year] = await Promise.all([
      this.prisma.subjects.findFirst({
        where: { id: data.subjectId, tenant_id: data.tenantId },
        select: { id: true },
      }),
      this.prisma.classes.findFirst({
        where: { id: data.classId, tenant_id: data.tenantId },
        select: { id: true },
      }),
      this.prisma.academic_years.findFirst({
        where: { id: data.academicYearId, tenant_id: data.tenantId },
        select: { id: true },
      }),
    ]);
    if (!subject) throw new NotFoundException('Subject not found');
    if (!klass) throw new NotFoundException('Class not found');
    if (!year) throw new NotFoundException('Academic year not found');
  }

  async removeSubjectAssignment(assignmentId: string, tenantId: string) {
    const existing = await this.prisma.subject_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
    });
    if (!existing) {
      throw new BadRequestException('Subject assignment not found');
    }
    return this.prisma.subject_assignments.deleteMany({
      where: { id: assignmentId, tenant_id: tenantId },
    });
  }

  async getAssignments(
    staffId: string,
    tenantId: string,
    academicYearId?: string,
  ) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: tenantId, deleted_at: null },
      select: { user_id: true },
    });

    if (!staff) {
      return [];
    }

    const where: Prisma.subject_assignmentsWhereInput = {
      teacher_user_id: staff.user_id,
      tenant_id: tenantId,
    };
    if (academicYearId) where.academic_year_id = academicYearId;

    return this.prisma.subject_assignments.findMany({
      where,
      include: {
        subjects: true,
        classes: true,
      },
      take: 100,
    });
  }
}
