import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';

export async function commitBulkAttendance(
  prisma: PrismaService,
  args: {
    tenantId: string;
    userId: string;
    classId: string;
    date: Date;
    studentIds: string[];
    status: string;
  },
) {
  return prisma.$transaction(async (tx) => {
    // A new/existing class-day row remains draft inside this transaction until
    // every entry is durable. Any entry failure rolls the parent upsert back.
    const record = await tx.attendance_records.upsert({
      where: {
        tenant_id_class_id_date: {
          tenant_id: args.tenantId,
          class_id: args.classId,
          date: args.date,
        },
      },
      create: {
        tenant_id: args.tenantId,
        class_id: args.classId,
        date: args.date,
        marked_by: args.userId,
        marked_at: new Date(),
        status: 'draft',
      },
      update: {},
    });
    const entries: Prisma.attendance_entriesUncheckedCreateInput[] =
      args.studentIds.map((studentId) => ({
        tenant_id: args.tenantId,
        attendance_record_id: record.id,
        student_id: studentId,
        status: args.status,
      }));
    const alreadyAbsent =
      args.status === 'absent'
        ? await tx.attendance_entries.findMany({
            // prisma-scan-allow-unbounded: the validated request DTO caps this
            // exact student_id IN-list at 100 and every prior absence is needed.
            where: {
              tenant_id: args.tenantId,
              attendance_record_id: record.id,
              student_id: { in: args.studentIds },
              status: 'absent',
            },
            select: { student_id: true },
          })
        : [];
    const priorAbsentIds = new Set(alreadyAbsent.map((row) => row.student_id));
    const newlyAbsentStudentIds =
      args.status === 'absent'
        ? args.studentIds.filter((id) => !priorAbsentIds.has(id))
        : [];
    const results = await upsertAttendanceEntriesInTransaction(
      tx,
      entries,
      args.tenantId,
    );
    const completed = await tx.attendance_records.updateMany({
      where: { id: record.id, tenant_id: args.tenantId },
      data: {
        status: 'completed',
        marked_by: args.userId,
        marked_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (completed.count !== 1) {
      throw new ConflictException('Attendance session changed concurrently');
    }
    return { record, results, newlyAbsentStudentIds };
  });
}
