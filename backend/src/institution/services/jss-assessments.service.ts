import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { isUndefinedTableError } from '../../common/pg-error.util';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { resolveJssScoreTenant, assertJssScoreWithinBounds } from './jss-tenant-guard'; // prettier-ignore
import { createAssessmentSerialized } from './jss-assessment-create.helper';
import { fetchCareerInterests } from './jss-career-interests.helper';
import {
  JSS_PRACTICAL_SCORE_DETAIL_SELECT,
  writeJssScoreSerialized,
} from './jss-score-write.helper';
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

    // INV-CONC-001 + INV-TIME-003: the dedup read, the day resolution and the
    // write live in one database-serialized unit (see the helper's contract).
    return createAssessmentSerialized(
      this.prisma,
      profile.tenant_id,
      userId,
      data,
    );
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
      select: JSS_PRACTICAL_SCORE_DETAIL_SELECT,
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

    return writeJssScoreSerialized(this.prisma, tenantId, userId, data, roles);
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

    // INV-TIME-001/002: career_exploration_activities.date is @db.Date on the
    // CORRECT model (schema.prisma `model career_exploration_activities`;
    // baseline DDL `"date" DATE NOT NULL`). A server-UTC `new Date()` is
    // truncated to the UTC calendar day, so an activity created at 01:30 in a
    // UTC+3 tenant filed under the PREVIOUS day. Default to the tenant-local
    // calendar day, exactly as the sibling assessment write does.
    const activityDay =
      data.activity_date ??
      (await resolveTenantLocalDate(this.prisma, profile.tenant_id));

    return this.prisma.career_exploration_activities.create({
      data: {
        tenant_id: profile.tenant_id,
        title: data.name,
        // activity_type is its own field; the portal's category → career_cluster.
        activity_type: data.activity_type ?? 'general',
        career_cluster: data.category,
        facilitator: data.facilitator,
        max_participants: data.max_participants,
        date: new Date(activityDay),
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

    // R113-04: this INSERT named `career_field` and `created_at`. Neither
    // column exists on ANY version of student_career_interests — the real
    // columns are `career_cluster` and `recorded_at` (baseline
    // migration.sql:5890-5900; `career_field` appears in no .sql file at all).
    // Every save therefore raised 42703 and the blanket catch below returned
    // {success:false} while the portal reported the interest as recorded. The
    // ON CONFLICT was doubly wrong: there is no unique index on
    // (student_id, career_cluster) either, so even the right column names would
    // have raised 42P10. Use a tenant-scoped UPDATE and INSERT only when it
    // matched nothing — which also keeps the original guarantee that a foreign
    // student_id can never overwrite another tenant's row.
    try {
      const updated = await this.prisma.$executeRaw`
        UPDATE student_career_interests
           SET notes = ${data.notes || null}
         WHERE tenant_id = ${profile.tenant_id}::uuid
           AND student_id = ${studentId}::uuid
           AND career_cluster = ${data.interest}
      `;
      if (updated === 0) {
        await this.prisma.$executeRaw`
          INSERT INTO student_career_interests (tenant_id, student_id, career_cluster, notes, recorded_at)
          VALUES (${profile.tenant_id}::uuid, ${studentId}::uuid, ${data.interest}, ${data.notes || null}, NOW())
        `;
      }
      return { success: true };
    } catch (error) {
      // Only a genuinely ABSENT relation is a soft-fail. A column/type/arbiter
      // error is a code fault and must surface as a 500 — swallowing it is
      // precisely what hid this write's total failure.
      if (!isUndefinedTableError(error)) throw error;
      return {
        success: false,
        message: 'Career interests table not available',
      };
    }
  }
}
