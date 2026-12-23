import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { logGradeMutation } from '../grades/grade-audit.helper';
import { departmentStaffWhere } from './hod-department-match.helper';
import {
  assertCanVerifyGrades,
  assertPendingGradeQueueReadable,
  HodCaller,
} from './hod-headship';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  createDepartmentAnnouncement,
  listDepartmentAnnouncements,
} from './hod-announcement-write.helper';
import {
  findPendingGradesPage,
  PendingGradesPage,
} from './hod-pending-grades.helper';
import { gradeAtSchools } from './grade-row-school.helper';
import {
  findAppliedHodDepartment,
  requireHodAppliedSchema,
} from './hod-applied-schema.helper';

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

  /**
   * One page of the pending-grade verification queue, OLDEST first. See
   * hod-pending-grades.helper: newest-first + a hard cap starved the oldest
   * pending grades forever, and nothing could page past the cap (F0870).
   */
  async findPendingGrades(
    departmentId: string,
    tenantId: string,
    caller?: HodCaller,
    page?: PendingGradesPage,
  ) {
    // Object-level auth, symmetric with verifyGrades: the BP-GRADE-APPROVE-001
    // grant in the department's school, then headship/delegation/role-row
    // narrowing. Grades the caller entered are not listed: they may not verify
    // them (FR-014).
    let schools: string[] | undefined;
    if (caller) {
      schools = await assertPendingGradeQueueReadable(
        this.prisma,
        departmentId,
        tenantId,
        caller,
      );
    } else {
      const dept = await findAppliedHodDepartment(this.prisma, {
        id: departmentId,
        tenant_id: tenantId,
      });
      if (!dept) throw new NotFoundException('Department not found');
    }

    return requireHodAppliedSchema('HOD grade verification', () =>
      findPendingGradesPage(
        this.prisma,
        {
          deleted_at: null,
          tenant_id: tenantId,
          verified_at: null,
          subjects: { is: { department_id: departmentId } },
          // Feature 30 FR-073: each mark's own school, not the department's.
          ...(schools ? { AND: [gradeAtSchools(schools)] } : {}),
          ...(caller ? { entered_by: { not: caller.userId } } : {}),
        },
        page,
      ),
    );
  }

  async verifyGrades(
    gradeIds: string[],
    verifierId: string,
    tenantId: string,
    roles?: string[],
    roleRows: readonly ActorRoleRow[] = [],
  ) {
    // Object-level auth: ADMIN/PRINCIPAL keep school-wide scope, but a plain HOD
    // may only verify grades whose subject sits in a department they head.
    const departmentIds = await assertCanVerifyGrades(
      this.prisma,
      gradeIds,
      tenantId,
      verifierId,
      roles,
      roleRows,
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
        subjects: { is: { department_id: { in: departmentIds } } },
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

  findDepartmentAnnouncements(
    departmentId: string,
    authorId: string,
    tenantId: string,
    caller: HodCaller,
  ) {
    return listDepartmentAnnouncements(
      this.prisma,
      departmentId,
      authorId,
      tenantId,
      caller,
    );
  }

  createAnnouncement(
    input: Parameters<typeof createDepartmentAnnouncement>[1],
    caller: HodCaller,
  ) {
    return createDepartmentAnnouncement(this.prisma, input, caller);
  }

  async getStats(departmentId: string, tenantId: string) {
    const department = await findAppliedHodDepartment(this.prisma, {
      id: departmentId,
      tenant_id: tenantId,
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
      requireHodAppliedSchema('HOD department stats', () =>
        this.prisma.grades.count({
          where: {
            deleted_at: null,
            tenant_id: tenantId,
            verified_at: null,
            subjects: { is: { department_id: departmentId } },
            AND: [
              gradeAtSchools(
                department.organization_id ? [department.organization_id] : [],
              ),
            ],
          },
        }),
      ),
    ]);

    return {
      departmentName: department.name,
      staffCount,
      activeDelegations,
      pendingGrades,
    };
  }
}
