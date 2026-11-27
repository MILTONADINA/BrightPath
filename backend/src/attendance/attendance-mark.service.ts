import {
  Injectable,
  Logger,
  Inject,
  forwardRef,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import {
  ATTENDANCE_CLASS_SCOPE_UNRESOLVED,
  ATTENDANCE_SCHOOL_SCOPE_DENIED,
  resolveAttendanceClassOrganizationFromSnapshot,
} from './attendance-class-ownership.helper';
import {
  consumeAttendanceMarkAuthorization,
  type AttendanceMarkAuthorization,
} from './attendance-mark-authorization.helper';
import { assertNotFutureTenantDay } from './attendance-tenant-day.helper';
import { commitBulkAttendance } from './attendance-mark-transaction.helper';
import {
  assertAttendanceBulkMarkingApproved,
  isAttendanceBulkMarkingApproved,
} from './attendance-bulk-policy.helper';
import { isAttendanceGuardianAbsenceNoticeApproved } from './attendance-guardian-notice-policy.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  narrowGuardianRecipientPairs,
} from '../identity/learner-relationship-path-narrowing.helper';

@Injectable()
export class AttendanceMarkService {
  private readonly logger = new Logger(AttendanceMarkService.name);

  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async markBulkAttendance(
    authorization: AttendanceMarkAuthorization,
    classId: string,
    date: Date,
    studentIds: string[],
    status: string,
  ) {
    const snapshot = consumeAttendanceMarkAuthorization(authorization);
    const { userId, tenantId, authorizedRoleRows } = snapshot;

    // BP-ATTENDANCE-BULK-001: refused before any read or write unless the school
    // approved bulk marking (403 with a typed reason).
    assertAttendanceBulkMarkingApproved(isAttendanceBulkMarkingApproved());

    // R113-37: the real "no future day" bound. The DTO validator can only
    // sanity-check the shape against UTC (it has no tenant, so no timezone);
    // this rejects anything past the TENANT's own calendar day before a single
    // row is written or a single guardian absence alert fans out.
    await assertNotFutureTenantDay(this.prisma, tenantId, date);

    // Object-level authz: a plain teacher may only mark a class assigned to them.
    // A class outside the caller's school scope (or outside the tenant) answers
    // 404, not 403, so another school's class identifiers are not confirmed.
    const organizationId = await resolveAttendanceClassOrganizationFromSnapshot(
      this.prisma,
      userId,
      classId,
      tenantId,
      authorizedRoleRows,
    ).catch((error: unknown) => {
      if (
        error instanceof ForbiddenException &&
        (error.message === ATTENDANCE_CLASS_SCOPE_UNRESOLVED ||
          error.message === ATTENDANCE_SCHOOL_SCOPE_DENIED)
      ) {
        throw new NotFoundException('Class not found');
      }
      throw error;
    });

    const { record, results, newlyAbsentStudentIds } =
      await commitBulkAttendance(this.prisma, {
        authorization: snapshot,
        classId,
        organizationId,
        date,
        studentIds,
        status,
      });

    this.auditService.log({
      tenantId,
      userId,
      action: 'CREATE',
      resourceType: 'BulkAttendance',
      resourceId: record.id,
      changes: {
        classId,
        date: date.toISOString(),
        studentCount: studentIds.length,
        status,
      },
    });
    // FR-002 / LB-08: no approved guardian absence notice exists, so an absent
    // mark sends nothing (deny by default; see the notice policy helper).
    if (
      isAttendanceGuardianAbsenceNoticeApproved() &&
      newlyAbsentStudentIds.length > 0
    ) {
      void this.notifyGuardiansOfAbsence(
        newlyAbsentStudentIds,
        tenantId,
        date,
        organizationId,
      ).catch((e) =>
        this.logger.warn(`Failed to notify absent students: ${String(e)}`),
      );
    }

    return results;
  }

  /**
   * Notify the GUARDIANS of absent students — not the students themselves. The
   * "Your child was marked absent" message is parent-addressed (push + SMS); a
   * prior version targeted students.profile_id, delivering (and SMS-billing) the
   * student a message meant for their parent. Resolve recipients via
   * student_guardians → guardians.user_id, dedupe, and skip guardians with no
   * linked account (user_id null) — they have no public_users row to receive it.
   */
  private async notifyGuardiansOfAbsence(
    studentIds: string[],
    tenantId: string,
    date: Date,
    organizationId: string,
  ): Promise<void> {
    const allLinks = await this.prisma.student_guardians.findMany({
      // INV-TRUTH-004: absence fan-out must resolve every guardian link before
      // per-recipient de-duplication; a cap silently skipped later families.
      where: { tenant_id: tenantId, student_id: { in: studentIds } },
      select: {
        student_id: true,
        guardians: { select: { user_id: true } },
        students: { select: { first_name: true, last_name: true } },
      },
      // prisma-scan-allow-unbounded: bounded to the already-validated absent
      // student id set; every link is required for complete guardian fan-out.
    });
    // FR-012/FR-017: identity.relationships ON keeps only guardian users with a
    // live guardian-purpose relationship for THAT absent learner; OFF: as-is.
    const links = await narrowGuardianRecipientPairs(
      this.prisma,
      tenantId,
      [organizationId],
      // INV-TENANCY-012: a guardian link with no linked account cannot be
      // delivered (the caller de-dupes on a real user id); drop it instead of
      // coercing '' through the narrowing helper.
      allLinks.flatMap((l) =>
        l.guardians?.user_id
          ? [{ ...l, userId: l.guardians.user_id, learnerId: l.student_id }]
          : [],
      ),
      GUARDIAN_PATH_PROJECTION,
    );

    // Per recipient, collect the absent student names so the "your child"
    // wording is correct, and dedupe so a guardian of several absentees gets a
    // single notification rather than one per child.
    const byGuardian = new Map<string, Set<string>>();
    for (const link of links) {
      const userId = link.guardians?.user_id;
      if (!userId) continue;
      const name =
        `${link.students?.first_name ?? ''} ${link.students?.last_name ?? ''}`.trim();
      const names = byGuardian.get(userId) ?? new Set<string>();
      if (name) names.add(name);
      byGuardian.set(userId, names);
    }
    if (byGuardian.size === 0) return;

    const dateStr = date.toISOString().split('T')[0];
    await Promise.allSettled(
      [...byGuardian.entries()].map(([guardianUserId, names]) =>
        this.notificationService.notifyAbsence(guardianUserId, tenantId, {
          date: dateStr,
          studentName: [...names].join(', '),
        }),
      ),
    );
  }
}
