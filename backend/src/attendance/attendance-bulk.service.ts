import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { toTimeOfDay } from '../common/time-of-day.helper';
import {
  checkEntryRefsInTenant,
  assertCanMarkEntries,
} from './attendance-write-authz.helper';
import { assertEntriesEnrolledInRecordClasses } from './attendance-entries-enrollment.helper';

@Injectable()
export class AttendanceBulkService {
  constructor(private prisma: PrismaService) {}

  async validateStudentEnrollments(
    studentIds: string[],
    classId: string,
    tenantId: string,
  ): Promise<void> {
    if (!studentIds.length) return;
    // classId is a classes.id, but student_enrollments keys on class_section_id.
    // Resolve the class's sections first, then match enrollment against them —
    // filtering class_section_id BY a classes.id matched nothing, so online
    // attendance-marking (Flutter) failed for every student.
    const sections = await this.prisma.class_sections.findMany({
      where: { class_id: classId, tenant_id: tenantId },
      select: { id: true },
      take: 200,
    });
    const sectionIds = sections.map((s) => s.id);
    const enrollments = sectionIds.length
      ? await this.prisma.student_enrollments.findMany({
          where: {
            student_id: { in: studentIds },
            class_section_id: { in: sectionIds },
            tenant_id: tenantId,
            status: { in: ENROLLED_STATUSES },
            deleted_at: null,
          },
          select: { student_id: true },
          // DISTINCT per student: >1 live enrolled row across the class's
          // sections must not inflate the count past `take` and truncate a
          // different student out (parity with sync-attendance-entries).
          distinct: ['student_id'],
          take: studentIds.length,
        })
      : [];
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

  /**
   * Cross-tenant FK guard for the direct attendance-entry write endpoints.
   * Delegates to the shared helper (also used by the single-entry upsert path
   * via the facade); kept as a method to preserve the public API + extract the
   * body so this service stays under the 200-line cap.
   */
  async assertEntryRefsInTenant(
    entries: Prisma.attendance_entriesUncheckedCreateInput[],
    tenantId: string,
  ): Promise<void> {
    return checkEntryRefsInTenant(this.prisma, entries, tenantId);
  }

  async bulkUpsertEntries(
    data: Prisma.attendance_entriesUncheckedCreateInput[],
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    if (data.length === 0) return [];
    // Reject entries pointing at another tenant's record/student before writing.
    await this.assertEntryRefsInTenant(data, tenantId);
    // Object-level authz: a plain teacher may only upsert entries into a class
    // they are assigned to (direct-entry path; the mark path pre-asserts, so it
    // passes no userId and this is a no-op there). Privileged roles bypass.
    await assertCanMarkEntries(this.prisma, data, tenantId, userId, roles);
    // Enrolment parity with the mark path, which pre-validates and passes no
    // userId (same convention as assertCanMarkEntries): the direct-entry
    // endpoints must not record attendance for a student who is not enrolled
    // in the referenced record's class.
    if (userId) {
      await assertEntriesEnrolledInRecordClasses(
        this.prisma,
        data,
        tenantId,
        (ids, classId, tenant) =>
          this.validateStudentEnrollments(ids, classId, tenant),
      );
    }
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
          // Coerce 'HH:mm' → Date for the @db.Time column (raw string 500s it).
          toCreate.push({
            ...entry,
            tenant_id: tenantId,
            arrival_time: toTimeOfDay(entry.arrival_time),
          });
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
                arrival_time: toTimeOfDay(u.arrival_time),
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
                arrival_time: toTimeOfDay(entry.arrival_time),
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
