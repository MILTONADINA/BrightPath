import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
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

    return this.prisma.jss_practical_assessments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      include: { jss_practical_scores: true },
      take: 100,
    });
  }

  async createAssessment(userId: string, data: CreatePracticalAssessmentDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.jss_practical_assessments.create({
      data: {
        tenant_id: profile.tenant_id,
        assessment_name: data.name,
        subject: data.subject,
        description: data.description,
        max_score: data.max_score ?? 100,
        assessment_date: data.due_date ? new Date(data.due_date) : new Date(),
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
        students: { include: { profiles: true } },
        profiles: true,
      },
      take: 100,
    });
  }

  async recordScore(userId: string, data: RecordPracticalScoreDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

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
        tenant_id: profile.tenant_id,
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
        activity_type: data.category ?? 'general',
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

    // Read from the same student_career_interests table recordCareerInterest
    // writes to, scoped by tenant + optional studentId. Wrapped in the same
    // graceful-degradation pattern: if the optional table is absent in a
    // deployment, return an empty list instead of 500-ing.
    try {
      const rows = studentId
        ? await this.prisma.$queryRaw<Record<string, unknown>[]>`
            SELECT * FROM student_career_interests
            WHERE tenant_id = ${profile.tenant_id}::uuid
              AND student_id = ${studentId}::uuid
            ORDER BY created_at DESC
            LIMIT 200`
        : await this.prisma.$queryRaw<Record<string, unknown>[]>`
            SELECT * FROM student_career_interests
            WHERE tenant_id = ${profile.tenant_id}::uuid
            ORDER BY created_at DESC
            LIMIT 200`;
      return rows;
    } catch {
      // envelope: graceful degradation when the optional
      // student_career_interests table is absent — the portal treats an empty
      // list as "no data", not an HTTP error.
      return [] as unknown[];
    }
  }

  async recordCareerInterest(userId: string, data: RecordCareerInterestDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const studentId = data.student_id || userId;

    try {
      await this.prisma.$executeRaw`
        INSERT INTO student_career_interests (tenant_id, student_id, career_field, notes, created_at)
        VALUES (${profile.tenant_id}, ${studentId}, ${data.interest}, ${data.notes || null}, NOW())
        ON CONFLICT (student_id, career_field) DO UPDATE SET notes = ${data.notes || null}, updated_at = NOW()
      `;
      return { success: true };
    } catch {
      // envelope: intentional 200 — graceful degradation when the optional
      // student_career_interests table is absent in a deployment; the
      // portal treats this as a soft-fail, not an HTTP error.
      return {
        success: false,
        message: 'Career interests table not available',
      };
    }
  }
}
