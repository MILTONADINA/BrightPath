import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { APP_ROLES } from '../auth/app-roles';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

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
    const allGrades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        class_section_id: { in: classIds },
        tenant_id: tenantId,
      },
      take: 500,
    });

    const gradesByKey = new Map<string, typeof allGrades>();
    for (const g of allGrades) {
      const key = `${g.class_section_id}|${g.subject_id}`;
      if (!gradesByKey.has(key)) gradesByKey.set(key, []);
      gradesByKey.get(key)!.push(g);
    }

    const results: Array<{
      class_id: string;
      average_score: number;
      pass_rate: number;
    }> = [];
    for (const c of classes) {
      const grades = gradesByKey.get(`${c.class_id}|${c.subject_id}`) ?? [];
      const total = grades.length;
      const avgScore =
        total > 0
          ? grades.reduce(
              (a, g) => a + (g.marks_obtained?.toNumber() ?? 0),
              0,
            ) / total
          : 0;
      const passRate =
        total > 0
          ? (grades.filter((g) => (g.marks_obtained?.toNumber() ?? 0) >= 50)
              .length /
              total) *
            100
          : 0;
      results.push({
        class_id: c.class_id,
        average_score: avgScore,
        pass_rate: passRate,
      });
    }
    return results;
  }

  // R69-06: shared guardian resolver — ONE student_guardians query for a set of
  // student ids, deduped to unique parents. Lets getClassParents AND
  // getAllParents avoid the per-class 2-query fan-out (sibling of the closed
  // BDB-7 owner-dashboard N+1).
  private async guardiansForStudents(studentIds: string[], tenantId: string) {
    if (!studentIds.length) return [];
    const studentGuardians = await this.prisma.student_guardians.findMany({
      where: { student_id: { in: studentIds }, tenant_id: tenantId },
      include: { guardians: true },
      take: 1000,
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
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: classId,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
      select: { student_id: true },
      take: 100,
    });
    return this.guardiansForStudents(
      enrollments.map((e) => e.student_id),
      tenantId,
    );
  }

  async getAllParents(userId: string, tenantId: string) {
    const classes = await this.classesService.getMyClasses(userId, tenantId);
    if (classes.length === 0) return [];
    // R69-06: ONE enrollments query across ALL the teacher's classes + ONE
    // guardians query, instead of getClassParents (2 queries) per class.
    const classIds = classes.map((c) => c.class_id);
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: { in: classIds },
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
      select: { student_id: true },
      take: 1000,
    });
    return this.guardiansForStudents(
      enrollments.map((e) => e.student_id),
      tenantId,
    );
  }

  async getParentsByIds(ids: string[], userId: string, tenantId: string) {
    if (!ids.length) return [];
    // A teacher may only resolve guardians reachable through their OWN classes,
    // not any guardian id in the tenant. getAllParents already emits the
    // normalized ParentProfile shape (full_name/phone) via guardiansForStudents,
    // so filtering it by the requested ids returns a shape identical to the
    // other three parent endpoints (no raw first_name/last_name/phone_primary
    // leak) and drops the redundant guardians re-query.
    const allowed = await this.getAllParents(userId, tenantId);
    const requested = new Set(ids);
    return allowed.filter((p) => requested.has(p.id));
  }
}
