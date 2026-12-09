import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assertCallerOwnsClass } from './teacher-class-ownership';
import type { TeacherCaller } from './teacher-caller';
import {
  guardianPage,
  type ParentsPageRequest,
} from './teacher-parents-page.helper';
import { loadTeacherAnalyticsPerformance } from './teacher-parent-analytics.helper';

@Injectable()
export class TeacherParentsService {
  constructor(
    private prisma: PrismaService,
    private classesService: TeacherClassesService,
  ) {}

  async getAnalyticsClasses(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.classesService.getMyClasses(userId, tenantId, caller);
  }

  async getAnalyticsPerformance(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return loadTeacherAnalyticsPerformance(
      this.prisma,
      this.classesService,
      userId,
      tenantId,
      caller,
    );
  }

  private async enrolledStudentIds(classIds: string[], tenantId: string) {
    if (!classIds.length) return [];
    const enrollments = await this.prisma.student_enrollments.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires the complete active
      // roster before the guardian join; the teacher-owned class-id set bounds
      // this read, while a fixed take makes later families disappear.
      where: {
        deleted_at: null,
        class_section_id: { in: classIds },
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
      select: { student_id: true },
    });
    return enrollments.map((row) => row.student_id);
  }

  // R69-06: one complete link read for the student set, deduped to parents.
  private async guardiansForStudents(
    studentIds: string[],
    tenantId: string,
    guardianIds?: string[],
  ) {
    if (!studentIds.length) return [];
    const studentGuardians = await this.prisma.student_guardians.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every link before
      // de-duplication; the complete student-id in-list bounds this read.
      where: {
        student_id: { in: studentIds },
        tenant_id: tenantId,
        ...(guardianIds ? { guardian_id: { in: guardianIds } } : {}),
      },
      include: { guardians: true },
    });
    const parents = new Map<
      string,
      {
        id: string;
        user_id: string | null;
        full_name: string;
        email: string | null;
        phone: string;
      }
    >();
    for (const sg of studentGuardians) {
      const g = sg.guardians;
      if (!parents.has(g.id)) {
        parents.set(g.id, {
          id: g.id,
          user_id: g.user_id,
          full_name: `${g.first_name} ${g.last_name}`,
          email: g.email,
          phone: g.phone_primary,
        });
      }
    }
    return Array.from(parents.values());
  }

  /**
   * SECURITY (object-level auth): a TEACHER may only read the guardian
   * contact PII (email + phone) for a class they actually teach. Without this
   * gate any teacher could enumerate class_section_id UUIDs in their tenant
   * and pull every other class's parents (cross-class IDOR). Admins legitimately
   * read any class, so the ownership check is skipped for them. Mirrors the
   * intersect-with-own-classes pattern in getParentsByIds.
   */
  async getClassParents(
    classId: string,
    userId: string,
    tenantId: string,
    caller: TeacherCaller | string[] = [],
  ) {
    const effectiveCaller = Array.isArray(caller)
      ? { userId, roles: caller }
      : caller;
    await assertCallerOwnsClass(
      this.prisma,
      classId,
      tenantId,
      effectiveCaller,
    );
    const studentIds = await this.enrolledStudentIds([classId], tenantId);
    return this.guardiansForStudents(studentIds, tenantId);
  }

  /**
   * With `page` (the HTTP route always passes one) the answer is one bounded,
   * id-ordered page of guardians (AE-03); without it, the complete set for
   * internal callers (INV-TRUTH-004).
   */
  async getAllParents(
    userId: string,
    tenantId: string,
    caller: TeacherCaller = { userId, roles: ['teacher'] },
    page?: ParentsPageRequest,
  ) {
    const classIds = await this.classesService.getParentAudienceClassIds(
      userId,
      tenantId,
      caller,
    );
    const studentIds = await this.enrolledStudentIds(classIds, tenantId);
    if (page) return guardianPage(this.prisma, studentIds, tenantId, page);
    return this.guardiansForStudents(studentIds, tenantId);
  }

  async getParentsByIds(
    ids: string[],
    userId: string,
    tenantId: string,
    caller: TeacherCaller = { userId, roles: ['teacher'] },
  ) {
    if (!ids.length) return [];
    // Scope and requested-id predicates meet on the same complete link query;
    // INV-TRUTH-004 forbids filtering a capped getAllParents result as total.
    const classIds = await this.classesService.getParentAudienceClassIds(
      userId,
      tenantId,
      caller,
    );
    const studentIds = await this.enrolledStudentIds(classIds, tenantId);
    return this.guardiansForStudents(studentIds, tenantId, ids);
  }
}
