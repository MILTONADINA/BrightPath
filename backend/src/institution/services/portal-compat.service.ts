import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import {
  PortalDailyReportDto,
  PortalMilestoneProgressDto,
  PortalReadingAssessmentDto,
} from '../dto/portal-compat.dto';

/**
 * Portal-Compat Service
 *
 * Backs the portal's legacy `/preprimary/*` and `/primary/*` mutation routes,
 * which carry `studentId` in the path and the date as `date`. Writes go to the
 * same `daily_activity_reports`, `child_milestone_progress` and `reading_levels`
 * tables as the canonical `/institution/*` endpoints. tenant_id is always
 * derived from the caller's JWT, never the request body.
 */
@Injectable()
export class PortalCompatService {
  constructor(private readonly prisma: PrismaService) {}

  private async ctx(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
      select: { id: true },
    });
    return { tenantId: profile.tenant_id, staffId: staff?.id ?? null };
  }

  /**
   * Canonical student-ownership guard (grades-tenant-guard rule). `studentId`
   * arrives from the URL path and is attacker-controlled, so confirm it belongs
   * to the caller's tenant before any write. Without this, the
   * non-tenant-scoped unique upsert keys ((student_id, report_date) /
   * (student_id, milestone_id)) would let a caller hit a foreign tenant's row
   * via the update branch, and reading_levels.create would attach a row to a
   * foreign student. 404 on miss (no cross-tenant existence leak). The Prisma
   * DB role bypasses RLS, so this code-level check is the only tenant boundary.
   */
  private async assertStudentInTenant(studentId: string, tenantId: string) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
  }

  async saveDailyReport(
    userId: string,
    studentId: string,
    dto: PortalDailyReportDto,
  ) {
    const { tenantId, staffId } = await this.ctx(userId);
    await this.assertStudentInTenant(studentId, tenantId);
    const reportDate = new Date(dto.date);
    const meals = dto.meals_summary
      ? ({ summary: dto.meals_summary } as Prisma.InputJsonValue)
      : ({} as Prisma.InputJsonValue);

    return this.prisma.daily_activity_reports.upsert({
      where: {
        student_id_report_date: {
          student_id: studentId,
          report_date: reportDate,
        },
      },
      update: {
        mood: dto.mood,
        highlights: dto.highlights,
        areas_to_work_on: dto.areas_to_work_on,
        bathroom_notes: dto.bathroom_notes,
        nap_quality: dto.nap_summary,
        meals_eaten: meals,
        teacher_notes: dto.teacher_notes,
        updated_at: new Date(),
      },
      create: {
        tenant_id: tenantId,
        student_id: studentId,
        report_date: reportDate,
        mood: dto.mood,
        highlights: dto.highlights,
        areas_to_work_on: dto.areas_to_work_on,
        bathroom_notes: dto.bathroom_notes,
        nap_quality: dto.nap_summary,
        meals_eaten: meals,
        teacher_notes: dto.teacher_notes,
        created_by: staffId,
      },
    });
  }

  async sendDailyReport(userId: string, studentId: string, date: string) {
    const { tenantId } = await this.ctx(userId);
    return this.prisma.daily_activity_reports.updateMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        report_date: new Date(date),
      },
      data: { sent_to_parent: true, sent_at: new Date() },
    });
  }

  async recordMilestoneProgress(
    userId: string,
    studentId: string,
    dto: PortalMilestoneProgressDto,
  ) {
    const { tenantId, staffId } = await this.ctx(userId);
    await this.assertStudentInTenant(studentId, tenantId);
    // Cross-tenant FK guard: milestoneId is attacker-controlled and Prisma
    // bypasses RLS, so confirm the milestone is the caller's before the write.
    // Otherwise the milestone-progress read's include:{developmental_milestones}
    // leaks a foreign tenant's milestone definition. 404 on miss (no leak).
    const milestone = await this.prisma.developmental_milestones.findFirst({
      where: { id: dto.milestoneId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!milestone) throw new NotFoundException('Milestone not found');
    // observed_date is @db.Date — a full `new Date()` instant truncates to the
    // UTC calendar date, off-by-one near tenant-local midnight. Store the
    // tenant-local calendar date instead.
    const observedDate = await resolveTenantLocalDate(this.prisma, tenantId);
    return this.prisma.child_milestone_progress.upsert({
      where: {
        student_id_milestone_id: {
          student_id: studentId,
          milestone_id: dto.milestoneId,
        },
      },
      update: {
        status: dto.status,
        notes: dto.notes,
        observed_date: observedDate,
        assessed_by: staffId,
        updated_at: new Date(),
      },
      create: {
        tenant_id: tenantId,
        student_id: studentId,
        milestone_id: dto.milestoneId,
        status: dto.status,
        notes: dto.notes,
        observed_date: observedDate,
        assessed_by: staffId,
      },
    });
  }

  async recordReadingAssessment(
    userId: string,
    studentId: string,
    dto: PortalReadingAssessmentDto,
  ) {
    const { tenantId, staffId } = await this.ctx(userId);
    await this.assertStudentInTenant(studentId, tenantId);
    // assessment_date is @db.Date — store the tenant-local calendar date so an
    // early-morning UTC+ create is not recorded one day early.
    const assessmentDate = await resolveTenantLocalDate(this.prisma, tenantId);
    // Idempotency: reading_levels.create has no unique constraint, so a
    // double-submit would otherwise duplicate the day's reading assessment.
    // Dedup on the natural key (tenant, student, assessment_date, level) and
    // return the existing row on a hit (mirrors the R78 immunization dedup).
    const existing = await this.prisma.reading_levels.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        assessment_date: assessmentDate,
        reading_level: dto.reading_level,
      },
    });
    if (existing) return existing;
    return this.prisma.reading_levels.create({
      data: {
        tenant_id: tenantId,
        student_id: studentId,
        assessment_date: assessmentDate,
        reading_level: dto.reading_level,
        fluency_wpm: dto.fluency_wpm ?? null,
        accuracy_percent:
          dto.accuracy_percent !== undefined
            ? new Prisma.Decimal(dto.accuracy_percent)
            : null,
        assessed_by: staffId,
      },
    });
  }
}
