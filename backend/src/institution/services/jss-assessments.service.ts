import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorRoleRow } from '../../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { resolveJssCallerTenant, resolveJssScoreTenant, assertJssScoreWithinBounds } from './jss-tenant-guard'; // prettier-ignore
import { createAssessmentSerialized } from './jss-assessment-create.helper';
import { learnerReadScopeWhere } from './institution-learner-scope.helper';
import {
  fetchCareerInterests,
  saveCareerInterest,
} from './jss-career-interests.helper';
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
    const tenantId = await resolveJssCallerTenant(this.prisma, userId);

    const where: Prisma.jss_practical_assessmentsWhereInput = {
      tenant_id: tenantId,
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
    const tenantId = await resolveJssCallerTenant(this.prisma, userId);

    // INV-CONC-001 + INV-TIME-003: the dedup read, the day resolution and the
    // write live in one database-serialized unit (see the helper's contract).
    return createAssessmentSerialized(this.prisma, tenantId, userId, data);
  }

  async getScores(userId: string, assessmentId?: string, studentId?: string) {
    const tenantId = await resolveJssCallerTenant(this.prisma, userId);

    // SEC-F8-SIB: one reachable learner, or only the caller's schools.
    const where: Prisma.jss_practical_scoresWhereInput =
      await learnerReadScopeWhere(this.prisma, tenantId, userId, studentId); // prettier-ignore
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
    const tenantId = await resolveJssCallerTenant(this.prisma, userId);

    return this.prisma.career_exploration_activities.findMany({
      where: { tenant_id: tenantId },
      take: 100,
    });
  }

  async createCareerActivity(userId: string, data: CreateCareerActivityDto) {
    const tenantId = await resolveJssCallerTenant(this.prisma, userId);

    // INV-TIME-001/002: career_exploration_activities.date is @db.Date on the
    // CORRECT model (schema.prisma `model career_exploration_activities`;
    // baseline DDL `"date" DATE NOT NULL`). A server-UTC `new Date()` is
    // truncated to the UTC calendar day, so an activity created at 01:30 in a
    // UTC+3 tenant filed under the PREVIOUS day. Default to the tenant-local
    // calendar day, exactly as the sibling assessment write does.
    const activityDay =
      data.activity_date ??
      (await resolveTenantLocalDate(this.prisma, tenantId));

    return this.prisma.career_exploration_activities.create({
      data: {
        tenant_id: tenantId,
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

  async getCareerInterests(
    userId: string,
    studentId?: string,
    authorizedRoleRows?: ActorRoleRow[],
  ) {
    const tenantId = await resolveJssCallerTenant(this.prisma, userId);

    return fetchCareerInterests(
      this.prisma,
      tenantId,
      userId,
      studentId,
      authorizedRoleRows,
    );
  }

  async recordCareerInterest(
    userId: string,
    data: RecordCareerInterestDto,
    authorizedRoleRows?: ActorRoleRow[],
  ) {
    const tenantId = await resolveJssCallerTenant(this.prisma, userId);

    return saveCareerInterest(
      this.prisma,
      tenantId,
      userId,
      data,
      authorizedRoleRows,
    );
  }
}
