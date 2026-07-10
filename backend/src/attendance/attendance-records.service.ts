import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { toTimeOfDay } from '../common/time-of-day.helper';
import { assertClassInTenant } from './attendance-record-fk-guard';
import { ATTENDANCE_ENTRIES_INCLUDE } from './attendance-entries-include';

@Injectable()
export class AttendanceRecordsService {
  constructor(private prisma: PrismaService) {}

  async createRecord(
    userId: string,
    data: Prisma.attendance_recordsUncheckedCreateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user || !user.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');
    await assertClassInTenant(this.prisma, user.tenant_id, data.class_id);
    return this.prisma.attendance_records.create({
      data: {
        class_id: data.class_id,
        date: new Date(data.date as unknown as string),
        notes: data.notes,
        tenant_id: user.tenant_id,
        marked_by: userId,
        marked_at: new Date(),
      },
    });
  }

  async upsertEntry(
    data: Prisma.attendance_entriesUncheckedCreateInput,
    tenantId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.attendance_entries.findFirst({
        where: {
          attendance_record_id: data.attendance_record_id,
          student_id: data.student_id,
          tenant_id: tenantId,
        },
      });
      if (existing) {
        return tx.attendance_entries.update({
          where: { id: existing.id },
          data: {
            status: data.status,
            notes: data.notes,
            arrival_time: toTimeOfDay(data.arrival_time),
          },
        });
      }
      return tx.attendance_entries.create({
        data: {
          ...data,
          tenant_id: tenantId,
          arrival_time: toTimeOfDay(data.arrival_time),
        },
      });
    });
  }
  async findAllRecords(
    userId: string,
    classId?: string,
    date?: Date,
    startDate?: Date,
    endDate?: Date,
    page = 1,
    limit = 25,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user || !user.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');

    const where: Prisma.attendance_recordsWhereInput = {
      tenant_id: user.tenant_id,
    };
    if (classId) where.class_id = classId;
    if (date) {
      where.date = date;
    } else if (startDate || endDate) {
      where.date = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDate ? { lte: endDate } : {}),
      };
    }
    const take = Math.min(limit, 100);
    const skip = (page - 1) * take;
    const [data, total] = await Promise.all([
      this.prisma.attendance_records.findMany({
        where,
        take,
        skip,
        include: {
          classes: true,
          attendance_entries: {
            include: {
              students: {
                select: {
                  id: true,
                  first_name: true,
                  last_name: true,
                  admission_number: true,
                },
              },
            },
          },
        },
        orderBy: { date: 'desc' },
      }),
      this.prisma.attendance_records.count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit: take, hasMore: page * take < total },
    };
  }
  async findStudentRecords(
    userId: string,
    studentId: string,
    fromDate?: Date,
    toDate?: Date,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');
    // Daily rows are attendance_entries under the class record; the standalone
    // `attendance` table is never written, so it always returned empty.
    const records: Prisma.attendance_recordsWhereInput = { tenant_id: user.tenant_id };
    if (fromDate || toDate)
      records.date = { ...(fromDate ? { gte: fromDate } : {}), ...(toDate ? { lte: toDate } : {}) };
    const entries = await this.prisma.attendance_entries.findMany({
      where: { student_id: studentId, attendance_records: records },
      take: 366,
      select: { status: true, attendance_records: { select: { date: true } } },
      orderBy: { attendance_records: { date: 'desc' } },
    });
    return entries.map((e) => ({
      status: e.status,
      date: e.attendance_records.date.toISOString().slice(0, 10),
    }));
  }
  private async assertRecordInTenant(id: string, tenantId: string) {
    const record = await this.prisma.attendance_records.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!record)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Attendance record not found or access denied',
        { recordId: id },
      );
  }

  // Narrow allowlist (no spread) — a phantom field can never reach Prisma.
  async updateRecord(
    id: string,
    data: { date?: string; status?: string; notes?: string },
    tenantId: string,
  ) {
    await this.assertRecordInTenant(id, tenantId);
    return this.prisma.attendance_records.update({
      where: { id },
      data: {
        ...(data.date !== undefined ? { date: new Date(data.date) } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
      include: {
        classes: true,
        attendance_entries: ATTENDANCE_ENTRIES_INCLUDE,
      },
    });
  }
  async removeRecord(id: string, tenantId: string) {
    await this.assertRecordInTenant(id, tenantId);
    return this.prisma.attendance_records.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
  async findOneRecord(id: string, tenantId: string) {
    return this.prisma.attendance_records.findFirst({
      where: { id, tenant_id: tenantId },
      include: { attendance_entries: ATTENDANCE_ENTRIES_INCLUDE },
    });
  }
}
