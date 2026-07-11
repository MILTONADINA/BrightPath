import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentInTenant } from '../../counseling/counseling.helpers';
import { toValidDate } from '../../common/date-query.helper';
import {
  CreateDailyReportDto,
  RecordFeedingLogDto,
  RecordNapLogDto,
  RecordToiletLogDto,
} from '../dto/institution.dto';

@Injectable()
export class PrePrimaryLogsService {
  constructor(private readonly prisma: PrismaService) {}

  // Cross-tenant FK guard: the body student_id is client-supplied and Prisma
  // bypasses RLS, so confirm it is the caller's before any log write (404).
  private assertStudent(tenantId: string, studentId: string): Promise<void> {
    return assertStudentInTenant(this.prisma, tenantId, studentId);
  }

  // Resolve the caller's tenant_id from their profile; 403 if absent. Shared by
  // the read methods so every tenant-scoped query funnels through one check.
  private async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    return profile.tenant_id;
  }

  // Resolve staff row id, or null: created_by/recorded_by are nullable @db.Uuid FKs onto `staff` (SetNull) — the auth id is not a staff.id, so a staff-less admin would trip an FK violation.
  private async resolveStaffId(userId: string): Promise<string | null> {
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    return staff?.id ?? null;
  }

  async getDailyReports(userId: string, studentId?: string, date?: string) {
    const tenantId = await this.resolveTenantId(userId);

    return this.prisma.daily_activity_reports.findMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId || undefined,
        // toValidDate → clean 400 on a malformed ?date (was an opaque Prisma 500).
        report_date: toValidDate(date, 'date'),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createDailyReport(userId: string, data: CreateDailyReportDto) {
    const tenantId = await this.resolveTenantId(userId);
    await this.assertStudent(tenantId, data.student_id);
    const staffId = await this.resolveStaffId(userId);

    return this.prisma.daily_activity_reports.create({
      data: {
        tenant_id: tenantId,
        student_id: data.student_id,
        report_date: new Date(data.report_date),
        mood: data.mood,
        activities: data.activities_summary
          ? JSON.stringify([data.activities_summary])
          : [],
        highlights: data.learning_highlights,
        areas_to_work_on: data.areas_to_work_on,
        bathroom_notes: data.bathroom_notes,
        nap_quality: data.nap_summary,
        meals_eaten: data.meal_summary
          ? JSON.stringify({ summary: data.meal_summary })
          : {},
        teacher_notes: data.teacher_notes,
        sent_to_parent: data.sent_to_parent || false,
        created_by: staffId,
      },
    });
  }

  async recordFeedingLog(userId: string, data: RecordFeedingLogDto) {
    const tenantId = await this.resolveTenantId(userId);
    await this.assertStudent(tenantId, data.student_id);
    const staffId = await this.resolveStaffId(userId);

    return this.prisma.feeding_logs.create({
      data: {
        tenant_id: tenantId,
        student_id: data.student_id,
        log_date: new Date(data.log_date),
        meal_type: data.meal_type,
        // feeding_time (required ISO) → Prisma maps the time portion to @db.Time(6).
        meal_time: new Date(data.feeding_time),
        ate_amount: data.amount_eaten,
        food_items: data.food_items ?? null,
        recorded_by: staffId,
      },
    });
  }

  async getFeedingLogs(userId: string, studentId: string, date?: string) {
    const tenantId = await this.resolveTenantId(userId);

    return this.prisma.feeding_logs.findMany({
      // Per-day filter (@db.Date equality) so "Today's Meals" shows only today.
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        log_date: toValidDate(date, 'date'),
      },
      orderBy: { log_date: 'desc' },
      take: 100,
    });
  }

  async getNapLogs(userId: string, studentId: string, date?: string) {
    const tenantId = await this.resolveTenantId(userId);

    return this.prisma.nap_logs.findMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        log_date: toValidDate(date, 'date'),
      },
      orderBy: { log_date: 'desc' },
      take: 100,
    });
  }

  async recordNapLog(userId: string, data: RecordNapLogDto) {
    const tenantId = await this.resolveTenantId(userId);
    await this.assertStudent(tenantId, data.student_id);
    const staffId = await this.resolveStaffId(userId);

    return this.prisma.nap_logs.create({
      data: {
        tenant_id: tenantId,
        student_id: data.student_id,
        log_date: new Date(data.log_date),
        // R70-08: start/end are full ISO datetimes; use directly (old concat = Invalid Date).
        nap_start: new Date(data.start_time),
        nap_end: data.end_time ? new Date(data.end_time) : null,
        duration_minutes: data.duration_minutes
          ? Number(data.duration_minutes)
          : null,
        quality: data.quality ?? null,
        notes: data.notes,
        recorded_by: staffId,
      },
    });
  }

  async recordToiletLog(userId: string, data: RecordToiletLogDto) {
    const tenantId = await this.resolveTenantId(userId);
    await this.assertStudent(tenantId, data.student_id);
    const staffId = await this.resolveStaffId(userId);

    return this.prisma.toilet_training_logs.create({
      data: {
        tenant_id: tenantId,
        student_id: data.student_id,
        log_date: new Date(data.log_date),
        // R70-08: log_time is a full @IsDateString ISO datetime — use directly
        // (the `${log_date}T${log_time}` concat made an Invalid Date).
        log_time: new Date(data.log_time),
        type: data.event_type,
        success: data.event_type === 'success',
        prompted: data.initiated_by === 'caregiver',
        notes: data.notes,
        recorded_by: staffId,
      },
    });
  }

  async getToiletLogs(
    userId: string,
    studentId: string,
    startDate?: string,
    endDate?: string,
  ) {
    const tenantId = await this.resolveTenantId(userId);

    const dateFilter: Prisma.DateTimeFilter = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    return this.prisma.toilet_training_logs.findMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        log_date: startDate || endDate ? dateFilter : undefined,
      },
      orderBy: { log_time: 'desc' },
      take: 100,
    });
  }
}
