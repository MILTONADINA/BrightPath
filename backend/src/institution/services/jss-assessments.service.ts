import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { resolveJssScoreTenant, assertJssScoreWithinBounds } from './jss-tenant-guard'; // prettier-ignore
import { duplicateAssessmentWhere } from './jss-assessment-dedup.helper';
import { fetchCareerInterests } from './jss-career-interests.helper';
import {
  CreatePracticalAssessmentDto,
  RecordPracticalScoreDto,
  CreateCareerActivityDto,
  RecordCareerInterestDto,
} from '../dto/institution.dto';

@Injectable()
export class JssAssessmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllAssessments(userId: string, subject?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.jss_practical_assessmentsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (subject && subject !== 'All Subjects') where.subject = subject;

    // Metadata only — no nested jss_practical_scores (a STUDENT reaches this).
    return this.prisma.jss_practical_assessments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createAssessment(userId: string, data: CreatePracticalAssessmentDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const existing = await this.prisma.jss_practical_assessments.findFirst({
      where: await duplicateAssessmentWhere(
        this.prisma,
        profile.tenant_id,
        data,
      ),
    });
    if (existing) return existing;

    // assessment_date is @db.Date and part of the dedup key — default to the
    // TENANT-LOCAL calendar day, not server-UTC (off-by-one near midnight).
    const assessmentDate = data.due_date
      ? new Date(data.due_date)
      : new Date(await resolveTenantLocalDate(this.prisma, profile.tenant_id));
    return this.prisma.jss_practical_assessments.create({
      data: {
        tenant_id: profile.tenant_id,
        assessment_name: data.name,
        subject: data.subject,
        description: data.description,
        max_score: data.max_score ?? 100,
        skills_assessed: data.skills_assessed ?? [],
        assessment_date: assessmentDate,
        created_by: userId,
      },
    });
  }

  async getScores(userId: string, assessmentId?: string, studentId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.jss_practical_scoresWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (assessmentId) where.assessment_id = assessmentId;
    if (studentId) where.student_id = studentId;

    return this.prisma.jss_practical_scores.findMany({
      where,
      include: {
        jss_practical_assessments: true,
        students: { select: { id: true, first_name: true, last_name: true } },
        // PII clamp (STUDENT/PARENT callers): grader profile = id + full_name only.
        profiles: { select: { id: true, full_name: true } },
      },
      take: 100,
    });
  }

  async recordScore(
    userId: string,
    data: RecordPracticalScoreDto,
    roles?: string[],
  ) {
    // Tenant + object-level authz guard (404 on miss; a plain teacher may only
    // overwrite a score they entered). Confirms both ids in-tenant pre-upsert.
    const { tenantId, maxScore } = await resolveJssScoreTenant(this.prisma, userId, data.assessment_id, data.student_id, roles); // prettier-ignore
    // Per-assessment ceiling: reject a score above the assessment max (>100%).
    assertJssScoreWithinBounds(data.score, maxScore);

    return this.prisma.jss_practical_scores.upsert({
      where: {
        assessment_id_student_id: {
          assessment_id: data.assessment_id,
          student_id: data.student_id,
        },
      },
      update: {
        score: data.score,
        teacher_comments: data.feedback ?? null,
        graded_by: userId,
        graded_at: new Date(),
      },
      create: {
        tenant_id: tenantId,
        assessment_id: data.assessment_id,
        student_id: data.student_id,
        score: data.score,
        teacher_comments: data.feedback ?? null,
        graded_by: userId,
        graded_at: new Date(),
      },
    });
  }

  async findAllCareerActivities(userId: string, _category?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.career_exploration_activities.findMany({
      where: { tenant_id: profile.tenant_id },
      take: 100,
    });
  }

  async createCareerActivity(userId: string, data: CreateCareerActivityDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.career_exploration_activities.create({
      data: {
        tenant_id: profile.tenant_id,
        title: data.name,
        // activity_type is its own field; the portal's category → career_cluster.
        activity_type: data.activity_type ?? 'general',
        career_cluster: data.category,
        facilitator: data.facilitator,
        max_participants: data.max_participants,
        date: data.activity_date ? new Date(data.activity_date) : new Date(),
        description: data.description,
        created_by: userId,
      },
    });
  }

  async getCareerInterests(userId: string, studentId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return fetchCareerInterests(this.prisma, profile.tenant_id, studentId);
  }

  async recordCareerInterest(userId: string, data: RecordCareerInterestDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const studentId = data.student_id || userId;

    try {
      // Tenant-scope DO UPDATE so a foreign student_id can't overwrite B's row.
      await this.prisma.$executeRaw`
        INSERT INTO student_career_interests (tenant_id, student_id, career_field, notes, created_at)
        VALUES (${profile.tenant_id}, ${studentId}, ${data.interest}, ${data.notes || null}, NOW())
        ON CONFLICT (student_id, career_field) DO UPDATE SET notes = ${data.notes || null}, updated_at = NOW()
        WHERE student_career_interests.tenant_id = ${profile.tenant_id}::uuid
      `;
      return { success: true };
    } catch {
      return {
        success: false,
        message: 'Career interests table not available',
      };
    }
  }
}
