import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  LMS_QUIZ_CAPABILITY_GRANTS,
  type LmsQuizCapabilityGrants,
} from './lms-quiz-journey-ports';
import {
  LMS_ATTEMPT_SELECT,
  assertLmsSchoolInScope,
  lmsQuizNotFound,
  toAttemptDto,
} from './lms-quiz-journey.helper';
import { listLiveQuizAssignments } from './lms-quiz-journey-publish.helper';
import { assertStaffAuthority } from './lms-quiz-journey-attempt.helper';
import type {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyAttemptListQueryDto,
  LmsQuizJourneyListQueryDto,
  LmsQuizJourneyQuizSummaryDto,
} from './dto/lms-quiz-journey.dto';

export interface LmsQuizJourneyPage<T> {
  items: T[];
  next_cursor: string | null;
}

/** Staff reads (keyset, default 25, max 100). Status and timing only: no questions, answers or keys. */
@Injectable()
export class LmsQuizJourneyReadService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_QUIZ_CAPABILITY_GRANTS)
    private readonly grants: LmsQuizCapabilityGrants,
  ) {}

  async listQuizzes(
    actorId: string,
    query: LmsQuizJourneyListQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyPage<LmsQuizJourneyQuizSummaryDto>> {
    const organizationId = query.organization_id;
    assertLmsSchoolInScope(scope, organizationId);
    const limit = query.limit ?? 25;
    const assignments = await listLiveQuizAssignments(
      this.prisma,
      tenantId,
      organizationId,
      actorId,
      new Date(),
    );
    if (assignments.length === 0) return { items: [], next_cursor: null };
    const rows = await this.prisma.lms_quiz_publications.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        OR: assignments.map((a) => ({
          class_section_id: a.class_section_id,
          subject_id: a.subject_id,
        })),
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      select: {
        id: true,
        quiz_id: true,
        version_no: true,
        window_opens_at: true,
        window_closes_at: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      items: page.map((r) => ({
        quiz_id: r.quiz_id,
        publication_id: r.id,
        version_no: r.version_no,
        window_opens_at: r.window_opens_at.toISOString(),
        window_closes_at: r.window_closes_at.toISOString(),
      })),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  async listAttempts(
    actorId: string,
    quizId: string,
    query: LmsQuizJourneyAttemptListQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyPage<LmsQuizJourneyAttemptDto>> {
    const organizationId = query.organization_id;
    assertLmsSchoolInScope(scope, organizationId);
    const limit = query.limit ?? 25;
    const publication = await this.prisma.lms_quiz_publications.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        quiz_id: quizId,
        ...(query.version ? { version_no: query.version } : {}),
      },
      orderBy: { version_no: 'desc' },
      select: { id: true, class_section_id: true, subject_id: true },
    });
    if (!publication) throw lmsQuizNotFound();
    await assertStaffAuthority(
      this.prisma,
      this.grants,
      'lms.quiz.attempts_read',
      tenantId,
      organizationId,
      actorId,
      publication,
    );
    const rows = await this.prisma.lms_attempt_timing.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        publication_id: publication.id,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      select: LMS_ATTEMPT_SELECT,
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const now = new Date();
    return {
      items: page.map((r) => toAttemptDto(r, now)),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }
}
