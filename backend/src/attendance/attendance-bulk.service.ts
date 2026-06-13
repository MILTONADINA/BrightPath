import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';

@Injectable()
export class AttendanceBulkService {
  constructor(private prisma: PrismaService) {}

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
      take: studentIds.length,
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
            status: entry.status,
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
      // R9-11: createMany on the @@unique([attendance_record_id, student_id])
      // key is not idempotent — two concurrent offline-sync replays both read
      // 'no existing entry', both create the same pair, and the loser throws
      // P2002, aborting the whole $transaction (500). Upsert on the unique key
      // instead so a duplicate replay is a no-op update, not a hard failure.
      if (toCreate.length > 0) {
        await Promise.all(
          toCreate.map((entry) =>
            tx.attendance_entries.upsert({
              where: {
                attendance_record_id_student_id: {
                  attendance_record_id: entry.attendance_record_id,
                  student_id: entry.student_id,
                },
              },
              create: entry,
              update: {
                status: entry.status,
                notes: entry.notes as string | undefined,
                arrival_time: entry.arrival_time as string | undefined,
              },
            }),
          ),
        );
      }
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
}
