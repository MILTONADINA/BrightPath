import {
  Injectable,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertLearnerWritable,
  learnerListScopeWhere,
  learnerReadScopeWhere,
  learnerRosterScopeWhere,
} from './institution-learner-scope.helper';
import { startOfTenantLocalDay } from '../../common/tenant-timezone.util';
import { CreateActivityAssessmentDto } from '../dto/institution.dto';
import { STUDENT_IDENTITY_SELECT } from './student-identity-select';

@Injectable()
export class PrePrimaryAssessmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireProfile(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    return { ...profile, tenant_id: profile.tenant_id };
  }

  async findAll(userId: string, studentId?: string) {
    const profile = await this.requireProfile(userId);

    // SEC-F8-SIB: one learner of the caller's school, or the school's list.
    const where: Prisma.activity_assessmentsWhereInput =
      await learnerReadScopeWhere(
        this.prisma,
        profile.tenant_id,
        userId,
        studentId,
      );
    if (studentId) where.student_id = studentId;

    return this.prisma.activity_assessments.findMany({
      where,
      include: {
        // PII clamp: NEVER project date_of_birth / national_id / guardian_* /
        // address. The activity-assessment UI renders only the student name.
        students: {
          select: { id: true, first_name: true, last_name: true },
        },
        // PII clamp: the assessor profile must expose ONLY id + full_name —
        // NEVER email / phone / consents to the assessment UI.
        profiles: { select: { id: true, full_name: true } },
      },
      orderBy: { assessment_date: 'desc' },
      take: 100,
    });
  }

  async create(userId: string, data: CreateActivityAssessmentDto) {
    const profile = await this.requireProfile(userId);

    // The body student_id is attacker-controlled and the Prisma DB role bypasses
    // RLS, so a foreign id only needs to exist in SOME tenant. Confirm it belongs
    // to the caller's tenant (404 on miss) before stamping a row with our tenant
    // — otherwise findAll's include:{students:{profiles}} join leaks that
    // tenant's student PII. Mirrors recordMilestoneProgress (same module).
    await assertLearnerWritable(
      this.prisma,
      profile.tenant_id,
      userId,
      data.student_id,
    );

    // Map each DTO field to its real activity_assessments column (confirmed
    // against prisma/schema.prisma). activity_name is NOT NULL — fall back to
    // activity_type when the caller omits it. skill_demonstrated is a NOT NULL
    // String[] — default to []. observations/engagement_level are nullable.
    return this.prisma.activity_assessments.create({
      data: {
        tenant_id: profile.tenant_id,
        assessed_by: userId,
        student_id: data.student_id,
        activity_type: data.activity_type,
        activity_name: data.activity_name ?? data.activity_type,
        engagement_level: data.engagement_level ?? null,
        skill_demonstrated: data.skill_demonstrated ?? [],
        observations: data.observations ?? null,
        assessment_date: data.assessment_date
          ? new Date(data.assessment_date)
          : new Date(),
      },
    });
  }

  async getStats(userId: string) {
    const profile = await this.requireProfile(userId);

    // assessment_date is @db.Date (calendar date at UTC midnight). Build the
    // 30-day lower bound from the tenant-local start-of-day at DATE granularity
    // — a mid-day `new Date(...setDate(-30))` instant drops the boundary day for
    // UTC+ (African) tenants whose local day is still current.
    const startOfToday = await startOfTenantLocalDay(
      this.prisma,
      profile.tenant_id,
    );
    const thirtyDaysAgo = new Date(startOfToday);
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);
    // SEC-F8-SIB: every tile counts only the caller's schools (ADR-006).
    const scope = await learnerListScopeWhere(this.prisma, profile.tenant_id, userId); // prettier-ignore

    const [totalAssessments, recentActivity, todayActivities, highEngagement] =
      await Promise.all([
        this.prisma.activity_assessments.count({
          where: scope,
        }),
        this.prisma.activity_assessments.count({
          where: {
            ...scope,
            assessment_date: { gte: thirtyDaysAgo },
          },
        }),
        this.prisma.activity_assessments.count({
          where: {
            ...scope,
            assessment_date: startOfToday,
          },
        }),
        this.prisma.activity_assessments.count({
          where: {
            ...scope,
            engagement_level: 'high',
          },
        }),
      ]);

    return {
      totalAssessments,
      recentActivity,
      todayActivities,
      highEngagement,
    };
  }

  // Completion tile for the ECD dashboard: count this tenant's daily activity
  // reports for the day (optionally filtered by date). Tenant-scoped count only
  // — no row data leaves the server.
  async getDailyReportStats(
    userId: string,
    date?: string,
  ): Promise<{ completed: number }> {
    const profile = await this.requireProfile(userId);

    // A bare ?date=garbage yields an Invalid Date; passing it to the report_date
    // filter throws RangeError in Prisma → 500. Reject it as a clean 400.
    let reportDate: Date | undefined;
    if (date) {
      reportDate = new Date(date);
      if (Number.isNaN(reportDate.getTime()))
        throw new BadRequestException('date must be a valid date');
    }

    const completed = await this.prisma.daily_activity_reports.count({
      where: {
        // SEC-F8-SIB: the caller's schools only.
        ...(await learnerListScopeWhere(
          this.prisma,
          profile.tenant_id,
          userId,
        )),
        report_date: reportDate,
      },
    });

    return { completed };
  }

  async getActiveStudents(userId: string) {
    const profile = await this.requireProfile(userId);

    // PII clamp: the roster picker renders only the student name/admission —
    // NEVER project date_of_birth / national_id / guardian_* / address to the
    // TEACHER caller. STUDENT_IDENTITY_SELECT already carries profiles.full_name.
    return this.prisma.students.findMany({
      // SEC-F8-SIB: the roster of the caller's schools only.
      where: {
        ...(await learnerRosterScopeWhere(
          this.prisma,
          profile.tenant_id,
          userId,
        )),
        deleted_at: null,
      },
      select: STUDENT_IDENTITY_SELECT,
      take: 100,
    });
  }
}
