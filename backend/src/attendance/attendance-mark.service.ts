import {
  Injectable,
  Logger,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { assertCanMarkClass } from './attendance-class-ownership.helper';

@Injectable()
export class AttendanceMarkService {
  private readonly logger = new Logger(AttendanceMarkService.name);

  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
    private bulk: AttendanceBulkService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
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

    // R8-27: upsert on the @@unique([tenant_id, class_id, date]) key instead of
    // read-then-create. Daily attendance is the high-frequency native-app
    // workflow and offline sync can replay the same class+date from several
    // devices; a plain find-then-create both-read-null and the losing create()
    // threw P2002 -> 500. The upsert reuses the existing record on a concurrent
    // submit, so a duplicate replay is idempotent rather than a hard failure.
    const record = await this.prisma.attendance_records.upsert({
      where: {
        tenant_id_class_id_date: {
          tenant_id: user.tenant_id,
          class_id: classId,
          date,
        },
      },
      create: {
        tenant_id: user.tenant_id,
        class_id: classId,
        date,
        marked_by: userId,
        marked_at: new Date(),
        status: 'completed',
      },
      update: {},
    });

    const entries: Prisma.attendance_entriesUncheckedCreateInput[] =
      studentIds.map((studentId) => ({
        tenant_id: user.tenant_id!,
        attendance_record_id: record.id,
        student_id: studentId,
        status,
      }));
    const results = await this.bulk.bulkUpsertEntries(entries, user.tenant_id);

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

    if (status === 'absent') {
      void this.notifyGuardiansOfAbsence(
        studentIds,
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
      where: { tenant_id: tenantId, student_id: { in: studentIds } },
      select: {
        student_id: true,
        guardians: { select: { user_id: true } },
        students: { select: { first_name: true, last_name: true } },
      },
      take: 1000,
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
