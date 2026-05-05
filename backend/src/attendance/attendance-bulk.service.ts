import {
  Injectable,
  Logger,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class AttendanceBulkService {
  private readonly logger = new Logger(AttendanceBulkService.name);

  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async validateStudentEnrollments(
    studentIds: string[],
    classId: string,
    tenantId: string,
  ): Promise<void> {
    if (!studentIds.length) return;
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        student_id: { in: studentIds },
        class_section_id: classId,
        tenant_id: tenantId,
        status: 'enrolled',
        deleted_at: null,
      },
      select: { student_id: true },
      take: 500,
    });
    const enrolledIds = new Set(enrollments.map((e) => e.student_id));
    const unenrolled = studentIds.filter((id) => !enrolledIds.has(id));
    if (unenrolled.length > 0) {
      throw new DomainException(
        ErrorCode.STUDENT_NOT_ENROLLED,
        `Students not enrolled in this class: ${unenrolled.join(', ')}`,
        { unenrolledStudentIds: unenrolled },
      );
    }
  }

  async bulkUpsertEntries(
    data: Prisma.attendance_entriesUncheckedCreateInput[],
    tenantId: string,
  ) {
    if (data.length === 0) return [];
    return this.prisma.$transaction(async (tx) => {
      const studentIds = data.map((e) => e.student_id);
      const recordIds = [...new Set(data.map((e) => e.attendance_record_id))];
      const existingEntries = await tx.attendance_entries.findMany({
        where: {
          attendance_record_id: { in: recordIds },
          student_id: { in: studentIds },
          tenant_id: tenantId,
        },
        take: 500,
      });
      const existingMap = new Map(
        existingEntries.map((e) => [
          `${e.attendance_record_id}|${e.student_id}`,
          e,
        ]),
      );
      const toUpdate: {
        id: string;
        status: string | undefined;
        notes: string | undefined | null;
        arrival_time: unknown;
      }[] = [];
      const toCreate: Prisma.attendance_entriesUncheckedCreateInput[] = [];
      for (const entry of data) {
        const key = `${entry.attendance_record_id}|${entry.student_id}`;
        const existing = existingMap.get(key);
        if (existing) {
          toUpdate.push({
            id: existing.id,
            status: entry.status as string | undefined,
            notes: entry.notes,
            arrival_time: entry.arrival_time,
          });
        } else {
          toCreate.push({ ...entry, tenant_id: tenantId });
        }
      }
      if (toUpdate.length > 0) {
        await Promise.all(
          toUpdate.map((u) =>
            tx.attendance_entries.update({
              where: { id: u.id },
              data: {
                status: u.status,
                notes: u.notes as string | undefined,
                arrival_time: u.arrival_time as string | undefined,
              },
            }),
          ),
        );
      }
      if (toCreate.length > 0)
        await tx.attendance_entries.createMany({ data: toCreate });
      return tx.attendance_entries.findMany({
        where: {
          attendance_record_id: { in: recordIds },
          student_id: { in: studentIds },
          tenant_id: tenantId,
        },
        take: 500,
      });
    });
  }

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

    await this.validateStudentEnrollments(studentIds, classId, user.tenant_id);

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
    const results = await this.bulkUpsertEntries(entries, user.tenant_id);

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
