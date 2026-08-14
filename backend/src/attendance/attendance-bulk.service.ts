import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assertEntriesEnrolledInRecordClasses } from './attendance-entries-enrollment.helper';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import {
  assertCanMarkEntries,
  checkEntryRefsInTenant,
} from './attendance-write-authz.helper';

@Injectable()
export class AttendanceBulkService {
  constructor(private prisma: PrismaService) {}

  async validateStudentEnrollments(
    studentIds: string[],
    classId: string,
    tenantId: string,
  ): Promise<void> {
    if (!studentIds.length) return;
    // classId is a classes.id, but enrollments key on class_section_id.
    const sections = await this.prisma.class_sections.findMany({
      where: { class_id: classId, tenant_id: tenantId },
      select: { id: true },
      take: 200,
    });
    const sectionIds = sections.map((section) => section.id);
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
          distinct: ['student_id'],
          take: studentIds.length,
        })
      : [];
    const enrolledIds = new Set(enrollments.map((row) => row.student_id));
    const unenrolled = studentIds.filter((id) => !enrolledIds.has(id));
    if (unenrolled.length > 0) {
      throw new DomainException(
        ErrorCode.STUDENT_NOT_ENROLLED,
        `Students not enrolled in this class: ${unenrolled.join(', ')}`,
        { unenrolledStudentIds: unenrolled },
      );
    }
  }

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
    await this.assertEntryRefsInTenant(data, tenantId);
    await assertCanMarkEntries(this.prisma, data, tenantId, userId, roles);
    if (userId) {
      await assertEntriesEnrolledInRecordClasses(
        this.prisma,
        data,
        tenantId,
        (ids, classId, tenant) =>
          this.validateStudentEnrollments(ids, classId, tenant),
      );
    }
    return this.prisma.$transaction((tx) =>
      upsertAttendanceEntriesInTransaction(tx, data, tenantId),
    );
  }
}
