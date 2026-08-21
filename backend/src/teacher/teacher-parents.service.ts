import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { APP_ROLES } from '../auth/app-roles';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

const PASS_PERCENTAGE = 50;

@Injectable()
export class TeacherParentsService {
  constructor(
    private prisma: PrismaService,
    private classesService: TeacherClassesService,
  ) {}

  async getAnalyticsClasses(userId: string, tenantId: string) {
    return this.classesService.getMyClasses(userId, tenantId);
  }

  async getAnalyticsPerformance(userId: string, tenantId: string) {
    const classes = await this.classesService.getMyClasses(userId, tenantId);
    if (classes.length === 0) return [];

    const classIds = classes.map((c) => c.class_id);
    // Full-set DB aggregation (NO row cap): mean percentage and the >=50%
    // pass fraction over EVERY matching grade per (class_section, subject),
    // not a capped 500-row sample that silently drops rows and skews the
    // figures. Aggregate the generated `percentage` column (marks/max*100),
    // NOT raw marks_obtained — raw marks break whenever max_marks != 100 (a
    // 20-point quiz would report 0% pass against a fixed 50). Mirrors
    // GradesTeacherPerformanceService.getClassPerformance (percentage +
    // PASS_PERCENTAGE) / TeacherWidgetsService.classPerformance.
    const gradeScope = {
      deleted_at: null,
      class_section_id: { in: classIds },
      tenant_id: tenantId,
    };
    const [avgAgg, passAgg] = await Promise.all([
      this.prisma.grades.groupBy({
        by: ['class_section_id', 'subject_id'],
        where: gradeScope,
        _avg: { percentage: true },
        _count: { _all: true },
      }),
      this.prisma.grades.groupBy({
        by: ['class_section_id', 'subject_id'],
        where: { ...gradeScope, percentage: { gte: PASS_PERCENTAGE } },
        _count: { _all: true },
      }),
    ]);

    const keyOf = (c: string, s: string) => `${c}|${s}`;
    const avgByKey = new Map(
      avgAgg.map((g) => [keyOf(g.class_section_id, g.subject_id), g]),
    );
    const passByKey = new Map(
      passAgg.map((g) => [
        keyOf(g.class_section_id, g.subject_id),
        g._count._all,
      ]),
    );

    return classes.map((c) => {
      const agg = avgByKey.get(keyOf(c.class_id, c.subject_id));
      const total = agg?._count._all ?? 0;
      const passCount = passByKey.get(keyOf(c.class_id, c.subject_id)) ?? 0;
      return {
        class_id: c.class_id,
        average_score: total > 0 ? Number(agg?._avg.percentage ?? 0) : 0,
        pass_rate: total > 0 ? (passCount / total) * 100 : 0,
      };
    });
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
    roles: string[] = [],
  ) {
    const isAdmin = roles.some(
      (r) => r === APP_ROLES.ADMIN || r === APP_ROLES.SCHOOL_ADMIN,
    );
    if (!isAdmin) {
      const classes = await this.classesService.getMyClasses(userId, tenantId);
      const ownsClass = classes.some((c) => c.class_id === classId);
      if (!ownsClass) return [];
    }
    const studentIds = await this.enrolledStudentIds([classId], tenantId);
    return this.guardiansForStudents(studentIds, tenantId);
  }

  async getAllParents(userId: string, tenantId: string) {
    const classes = await this.classesService.getMyClasses(userId, tenantId);
    if (classes.length === 0) return [];
    const classIds = classes.map((c) => c.class_id);
    const studentIds = await this.enrolledStudentIds(classIds, tenantId);
    return this.guardiansForStudents(studentIds, tenantId);
  }

  async getParentsByIds(ids: string[], userId: string, tenantId: string) {
    if (!ids.length) return [];
    // Scope and requested-id predicates meet on the same complete link query;
    // INV-TRUTH-004 forbids filtering a capped getAllParents result as total.
    const classes = await this.classesService.getMyClasses(userId, tenantId);
    const studentIds = await this.enrolledStudentIds(
      classes.map((c) => c.class_id),
      tenantId,
    );
    return this.guardiansForStudents(studentIds, tenantId, ids);
  }
}
