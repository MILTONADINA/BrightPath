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
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user || !user.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');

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
      void (async () => {
        try {
          const students = await this.prisma.students.findMany({
            where: { id: { in: studentIds }, tenant_id: user.tenant_id! },
            // R31-01: notifications.recipient_id FKs public_users(id); a raw
            // students.id is the wrong namespace and FK-violates (P2003) — swallowed
            // by the allSettled below while we believe the parent was notified.
            // Resolve the recipient user identity via students.profile_id.
            select: {
              profile_id: true,
              first_name: true,
              last_name: true,
            },
            take: 500,
          });
          // Skip students with no linked user identity (profile_id is null) — they
          // have no public_users row to receive the notification.
          const recipients = students.filter((s) => Boolean(s.profile_id));
          await Promise.allSettled(
            recipients.map(async (s) =>
              this.notificationService.notifyAbsence(
                s.profile_id!,
                user.tenant_id!,
                {
                  date: date.toISOString().split('T')[0],
                  studentName: `${s.first_name} ${s.last_name}`,
                },
              ),
            ),
          );
        } catch (e) {
          this.logger.warn(`Failed to notify absent students: ${String(e)}`);
        }
      })();
    }

    return results;
  }
}
