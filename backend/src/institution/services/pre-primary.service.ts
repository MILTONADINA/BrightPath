import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  CreateActivityAssessmentDto,
  RecordMilestoneProgressDto,
  CreateDailyReportDto,
  RecordFeedingLogDto,
  RecordNapLogDto,
  RecordToiletLogDto,
} from '../dto/institution.dto';

@Injectable()
export class PrePrimaryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, studentId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.activity_assessmentsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (studentId) where.student_id = studentId;

    return this.prisma.activity_assessments.findMany({
      where,
      include: {
        students: {
          include: { profiles: true },
        },
        profiles: true, // Assessed by
      },
      orderBy: { assessment_date: 'desc' },
      take: 100,
    });
  }

  async create(userId: string, data: CreateActivityAssessmentDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.activity_assessments.create({
      data: {
        tenant_id: profile.tenant_id,
        assessed_by: userId,
        student_id: data.student_id,
        activity_type: data.activity_type,
        activity_name: data.activity_type,
        observations: data.notes,
        engagement_level: data.score?.toString(),
        assessment_date: data.assessment_date
          ? new Date(data.assessment_date)
          : new Date(),
      },
    });
  }

  async getStats(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Aggregate logic
    // Count assessments, calculate averages, etc.
    const totalAssessments = await this.prisma.activity_assessments.count({
      where: { tenant_id: profile.tenant_id },
    });

    const recentActivity = await this.prisma.activity_assessments.count({
      where: {
        tenant_id: profile.tenant_id,
        assessment_date: {
          gte: new Date(new Date().setDate(new Date().getDate() - 30)),
        },
      },
    });

    // Dummy improvement stat for now
    return {
      totalAssessments,
      averageEngagement: 'High', // Placeholder: needs aggregation on string/enum
      mostassessedActivity: 'Play', // Placeholder
      recentActivity,
    };
  }

  async getActiveStudents(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.students.findMany({
      where: {
        tenant_id: profile.tenant_id,
        // Status filtering handled at query level, not schema constraint
      },
      include: {
        profiles: true,
      },
      take: 100,
    });
  }

  // ===========================================
  // Milestones
  // ===========================================

  async getMilestones(userId: string, domain?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.developmental_milestones.findMany({
      where: {
        tenant_id: profile.tenant_id,
        domain: domain || undefined,
      },
      orderBy: { age_range_months_min: 'asc' },
      take: 100,
    });
  }

  async getMilestoneProgress(userId: string, studentId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.child_milestone_progress.findMany({
      where: {
        tenant_id: profile.tenant_id,
        student_id: studentId,
      },
      include: {
        developmental_milestones: true,
      },
      orderBy: { observed_date: 'desc' },
      take: 100,
    });
  }

  async recordMilestoneProgress(
    userId: string,
    data: RecordMilestoneProgressDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Resolve staff ID
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    const staffId = staff?.id || userId; // Best effort

    // Check if progress already exists
    const existing = await this.prisma.child_milestone_progress.findUnique({
      where: {
        student_id_milestone_id: {
          student_id: data.student_id,
          milestone_id: data.milestone_id,
        },
      },
    });

    if (existing) {
      return this.prisma.child_milestone_progress.update({
        where: { id: existing.id },
        data: {
          status: data.status,
          observed_date: data.observed_date
            ? new Date(data.observed_date)
            : new Date(),
          notes: data.notes,
          assessed_by: staffId,
        },
      });
    }

    return this.prisma.child_milestone_progress.create({
      data: {
        tenant_id: profile.tenant_id,
        assessed_by: staffId,
        student_id: data.student_id,
        milestone_id: data.milestone_id,
        status: data.status,
        observed_date: data.observed_date
          ? new Date(data.observed_date)
          : new Date(),
        notes: data.notes,
      },
    });
  }

  // ===========================================
  // Daily Reports
  // ===========================================

  async getDailyReports(userId: string, studentId?: string, date?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.daily_activity_reports.findMany({
      where: {
        tenant_id: profile.tenant_id,
        student_id: studentId || undefined,
        report_date: date ? new Date(date) : undefined,
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createDailyReport(userId: string, data: CreateDailyReportDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Resolve staff ID for created_by
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    const staffId = staff?.id || userId;

    return this.prisma.daily_activity_reports.create({
      data: {
        tenant_id: profile.tenant_id,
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

  // ===========================================
  // Logs (Feeding, Nap, Toilet)
  // ===========================================

  async recordFeedingLog(userId: string, data: RecordFeedingLogDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    const staffId = staff?.id || userId;

    return this.prisma.feeding_logs.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id,
        log_date: new Date(data.log_date),
        meal_type: data.meal_type,
        ate_amount: data.amount_eaten, // Mapped from frontend input
        recorded_by: staffId,
      },
    });
  }

  async getFeedingLogs(userId: string, studentId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.feeding_logs.findMany({
      where: { tenant_id: profile.tenant_id, student_id: studentId },
      orderBy: { log_date: 'desc' },
      take: 100,
    });
  }

  async recordNapLog(userId: string, data: RecordNapLogDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    const staffId = staff?.id || userId;

    return this.prisma.nap_logs.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id,
        log_date: new Date(data.log_date),
        nap_start: new Date(`${data.log_date}T${data.start_time}`),
        nap_end: data.end_time
          ? new Date(`${data.log_date}T${data.end_time}`)
          : null,
        duration_minutes: data.duration_minutes
          ? Number(data.duration_minutes)
          : null,
        notes: data.notes,
        recorded_by: staffId,
      },
    });
  }

  async recordToiletLog(userId: string, data: RecordToiletLogDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    const staffId = staff?.id || userId;

    return this.prisma.toilet_training_logs.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id,
        log_date: new Date(data.log_date),
        log_time: new Date(`${data.log_date}T${data.log_time}`),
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
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const dateFilter: Prisma.DateTimeFilter = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    return this.prisma.toilet_training_logs.findMany({
      where: {
        tenant_id: profile.tenant_id,
        student_id: studentId,
        log_date: startDate || endDate ? dateFilter : undefined,
      },
      orderBy: { log_time: 'desc' },
      take: 100,
    });
  }
}
