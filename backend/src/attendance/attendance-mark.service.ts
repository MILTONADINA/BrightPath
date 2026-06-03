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

    let record = await this.prisma.attendance_records.findUnique({
      where: {
        tenant_id_class_id_date: {
          tenant_id: user.tenant_id,
          class_id: classId,
          date,
        },
      },
    });
    if (!record) {
      record = await this.prisma.attendance_records.create({
        data: {
          tenant_id: user.tenant_id,
          class_id: classId,
          date,
          marked_by: userId,
          marked_at: new Date(),
          status: 'completed',
        },
      });
    }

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
            select: { id: true, first_name: true, last_name: true },
            take: 500,
          });
          const nameMap = new Map(
            students.map((s) => [s.id, `${s.first_name} ${s.last_name}`]),
          );
          await Promise.allSettled(
            studentIds.map(async (studentId) => {
              const name = nameMap.get(studentId);
              if (name)
                await this.notificationService.notifyAbsence(
                  studentId,
                  user.tenant_id!,
                  { date: date.toISOString().split('T')[0], studentName: name },
                );
            }),
          );
        } catch (e) {
          this.logger.warn(`Failed to notify absent students: ${String(e)}`);
        }
      })();
    }

    return results;
  }
}
