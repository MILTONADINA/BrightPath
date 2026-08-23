import {
  Injectable,
  Logger,
  ForbiddenException,
  Inject,
  forwardRef,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { assertCanMarkClass } from './attendance-class-ownership.helper';
import { assertNotFutureTenantDay } from './attendance-tenant-day.helper';
import { commitBulkAttendance } from './attendance-mark-transaction.helper';
import { EventsService } from '../events/events.service';

@Injectable()
export class AttendanceMarkService {
  private readonly logger = new Logger(AttendanceMarkService.name);

  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
    private bulk: AttendanceBulkService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    @Optional() private events?: EventsService,
  ) {}

  async markBulkAttendance(
    userId: string,
    classId: string,
    date: Date,
    studentIds: string[],
    status: string,
    roles?: string[],
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user || !user.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');

    // R113-37: the real "no future day" bound. The DTO validator can only
    // sanity-check the shape against UTC (it has no tenant, so no timezone);
    // this rejects anything past the TENANT's own calendar day before a single
    // row is written or a single guardian absence alert fans out.
    await assertNotFutureTenantDay(this.prisma, user.tenant_id, date);

    // Object-level authz: a plain teacher may only mark a class assigned to them.
    await assertCanMarkClass(
      this.prisma,
      userId,
      classId,
      user.tenant_id,
      roles,
    );

    await this.bulk.validateStudentEnrollments(
      studentIds,
      classId,
      user.tenant_id,
    );

    const { record, results, newlyAbsentStudentIds } =
      await commitBulkAttendance(this.prisma, {
        tenantId: user.tenant_id,
        userId,
        classId,
        date,
        studentIds,
        status,
      });

    this.auditService.log({
      tenantId: user.tenant_id,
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
    this.events?.emitAttendanceUpdate(user.tenant_id, {
      recordId: record.id,
      classId,
      date: date.toISOString(),
      studentCount: studentIds.length,
      status,
    });

    if (newlyAbsentStudentIds.length > 0) {
      void this.notifyGuardiansOfAbsence(
        newlyAbsentStudentIds,
        user.tenant_id,
        date,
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
  ): Promise<void> {
    const links = await this.prisma.student_guardians.findMany({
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
