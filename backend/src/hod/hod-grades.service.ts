import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { logGradeMutation } from '../grades/grade-audit.helper';
import { Prisma } from '@prisma/client';
import { departmentStaffWhere } from './hod-department-match.helper';
import {
  assertCanVerifyGrades,
  assertHeadsDepartment,
  findHeadedDepartmentNames,
  HodCaller,
  isPrivilegedDeptRole,
} from './hod-headship';

/**
 * HodGradesService — grades/announcements/stats methods split from HodService.
 */
@Injectable()
export class HodGradesService {
  constructor(
    private readonly prisma: PrismaService,
    // @Global leaf (AuditModule) — plain injection, mirrors grades-crud.
    private readonly auditService: AuditService,
  ) {}

  async findPendingGrades(
    departmentId: string,
    tenantId: string,
    caller?: HodCaller,
  ) {
    // Object-level auth: a privileged role (ADMIN/PRINCIPAL/…) keeps school-wide
    // scope, but a plain HOD may only read pending grades for a department they
    // head — symmetric with verifyGrades / assertCanVerifyGrades. Without this,
    // any HOD heading one department could read every unverified grade (and
    // student PII) across all departments in the tenant.
    if (caller && !isPrivilegedDeptRole(caller.roles)) {
      // Assert the caller actually heads the requested :id department (the
      // controller only existence-checks it otherwise).
      await assertHeadsDepartment(
        this.prisma,
        departmentId,
        tenantId,
        caller.userId,
        caller.roles,
      );
      const deptNames = await findHeadedDepartmentNames(
        this.prisma,
        tenantId,
        caller.userId,
      );
      if (deptNames.length === 0) {
        throw new ForbiddenException(
          'You can only read grades for a department you head',
        );
      }
      return this.prisma.grades.findMany({
        where: {
          deleted_at: null,
          tenant_id: tenantId,
          verified_at: null,
          subjects: { is: { category: { in: deptNames } } },
        },
        include: this.pendingGradesInclude(),
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    }

    // Privileged (or internal, callerless) path: validate department exists and
    // return school-wide pending grades.
    const dept = await this.prisma.departments.findFirst({
      where: { id: departmentId, tenant_id: tenantId },
    });
    if (!dept) throw new NotFoundException('Department not found');

    return this.prisma.grades.findMany({
      where: { deleted_at: null, tenant_id: tenantId, verified_at: null },
      include: this.pendingGradesInclude(),
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  /** Shared include shape for pending-grade reads (student identity + subject). */
  private pendingGradesInclude(): Prisma.gradesInclude {
    return {
      students: {
        select: {
          admission_number: true,
          profiles: { select: { full_name: true } },
        },
      },
      subjects: { select: { name: true, code: true } },
    };
  }

  async verifyGrades(
    gradeIds: string[],
    verifierId: string,
    tenantId: string,
    roles?: string[],
  ) {
    // Object-level auth: ADMIN/PRINCIPAL keep school-wide scope, but a plain HOD
    // may only verify grades whose subject sits in a department they head.
    await assertCanVerifyGrades(
      this.prisma,
      gradeIds,
      tenantId,
      verifierId,
      roles,
    );

    // CAS: only stamp still-UNVERIFIED grades. Verification provenance is
    // write-once — without the `verified_at: null` guard this re-stamps
    // already-verified grades and clobbers the original verifier
    // (verified_by/verified_at), so the first verifier's record is lost. Every
    // sibling lock path guards on `verified_at: null` (grades-publish.helper
    // publishGradesBulkCas, grades-crud).
    const res = await this.prisma.grades.updateMany({
      where: {
        id: { in: gradeIds },
        tenant_id: tenantId,
        deleted_at: null,
        verified_at: null,
      },
      data: { verified_at: new Date(), verified_by: verifierId },
    });
    // Locking grades is a mutation the audit trail must record — mirror the
    // grade-publish convention (grades-crud publishBulk) so a HOD verifying
    // (locking) grades leaves the same tamper-evident trail. Best-effort:
    // AuditService.log is fire-and-forget and never blocks the write.
    logGradeMutation(
      this.auditService,
      tenantId,
      verifierId,
      'UPDATE',
      'bulk',
      {
        operation: 'verify',
        gradeIds,
      },
    );
    return res;
  }

  async findDepartmentAnnouncements(authorId: string, tenantId: string) {
    return this.prisma.announcements.findMany({
      where: { tenant_id: tenantId, author_id: authorId },
      orderBy: { created_at: 'desc' },
      take: 20,
    });
  }

  async createAnnouncement(data: Prisma.announcementsUncheckedCreateInput) {
    return this.prisma.announcements.create({
      data: { ...data, is_published: true, publish_at: new Date() },
    });
  }

  async getStats(departmentId: string, tenantId: string) {
    const department = await this.prisma.departments.findFirst({
      where: { id: departmentId, tenant_id: tenantId },
    });
    if (!department) throw new NotFoundException('Department not found');

    const [staffCount, activeDelegations, pendingGrades] = await Promise.all([
      this.prisma.staff.count({
        // Match the department UUID (API create path) as well as its name
        // (legacy importer) — see hod-department-match.helper.
        where: departmentStaffWhere(tenantId, department.id, department.name),
      }),
      this.prisma.department_delegations.count({
        where: {
          department_id: departmentId,
          tenant_id: tenantId,
          is_active: true,
        },
      }),
      this.prisma.grades.count({
        where: { deleted_at: null, tenant_id: tenantId, verified_at: null },
      }),
    ]);

    return {
      departmentName: department.name,
      staffCount,
      activeDelegations,
      pendingGrades,
    };
  }
}
