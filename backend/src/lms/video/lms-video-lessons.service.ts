import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import {
  LMS_VIDEO_PROVIDER_OPERATIONS as OPS,
  isLmsVideoProviderGranted,
} from '../../common/capabilities/lms-video-provider.capabilities';
import {
  VIDEO_SIGNALS,
  decideScheduleReplay,
  evaluateJoin,
  evaluateScheduleAuthority,
  evaluateVideoOperation,
  lessonVersionKey,
  type ProviderSessionState,
} from '../../common/graph-lms-video-provider-policy-helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  emptyCursorPage,
  toCursorPage,
} from '../../common/keyset-pagination.helper';
import { rolesEffectiveInOrganization as rolesIn } from '../../common/organization-scope.helper';
import { resolveTenantTimezone } from '../../common/tenant-timezone.util';
import {
  VIDEO_PROVIDER_ADAPTER,
  type VideoProviderAdapter,
} from '../../integrations/video-adapters/video-provider.adapter';
import { LmsVideoWebhookService } from '../../integrations/lms-video-webhook.service';
import { PrismaService } from '../../prisma/prisma.service';
import { loadEffectiveTeachingAssignments } from '../../teacher/teacher-effective-assignment.helper';
import type * as D from './dto/lms-video-lessons.dto';
import * as J from './lms-video-join.helper';
import * as L from './lms-video-lessons.helper';
import { releaseHeldAfterReconcile } from './lms-video-release-held.helper';

/** FR-002 / US-72.2: one provider room per lesson version; personal joins only. */
@Injectable()
export class LmsVideoLessonsService {
  private readonly logger = new Logger(LmsVideoLessonsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(VIDEO_PROVIDER_ADAPTER) private readonly adapter: VideoProviderAdapter,
    private readonly callbacks: LmsVideoWebhookService,
  ) {}

  async schedule(
    actor: L.LmsVideoActor,
    idempotencyKey: string,
    dto: D.LmsVideoLessonsScheduleDto,
  ): Promise<D.LmsVideoLessonsLessonResponseDto> {
    const { tenantId, actorId } = actor;
    const organizationId = await L.resolveClassSchool(this.prisma, tenantId, actor.scope, dto.class_id);
    const scope = { tenantId, organizationId, classId: dto.class_id, subjectId: dto.subject_id };
    const [facts, assignments, timezone] = await Promise.all([
      L.loadVideoProfileFacts(this.prisma, tenantId, organizationId, 'schedule'),
      J.currentAssignmentsFor(this.prisma, scope, actorId),
      resolveTenantTimezone(this.prisma, tenantId),
    ]);
    const interval = L.lessonIntervalFromLocal(timezone, dto);
    const refusal = evaluateScheduleAuthority({
      operationEnabled: evaluateVideoOperation('schedule', facts).enabled,
      hasCapability: isLmsVideoProviderGranted(OPS.LESSON_SCHEDULE, rolesIn(actor.roleRows, organizationId)),
      assignmentCurrent: assignments.length > 0,
      ...interval,
    });
    if (refusal || !facts?.account_ref) {
      L.auditScheduleDenied(this.audit, tenantId, actorId, refusal ?? 'operation_disabled');
      throw L.scheduleRefusal(refusal ?? 'operation_disabled');
    }
    const providerAccountRef = facts.account_ref;
    const digest = L.scheduleRequestDigest({ idempotencyKey, actorId, dto });
    const versionKey = lessonVersionKey({ ...scope, classSectionId: dto.class_id, ...interval, timezone });
    let lesson: L.ExistingLesson | null = null;
    // Two passes: a concurrent duplicate that wins the unique key is re-read and replayed.
    for (let attempt = 0; attempt < 2 && !lesson; attempt += 1) {
      const existing = await L.findExistingLesson(this.prisma, tenantId, organizationId, dto.intent_id, versionKey);
      const verdict = decideScheduleReplay(existing, { intent_id: dto.intent_id, request_digest: digest });
      if (verdict === 'already_scheduled' && existing) throw L.lessonAlreadyScheduled(existing.id);
      lesson =
        verdict === 'replay'
          ? existing
          : await L.createLessonWithSession(this.prisma, this.audit, {
              ...scope,
              actorId,
              intentId: dto.intent_id,
              requestDigest: digest,
              versionKey,
              interval,
              timezone,
              assignmentVersion: L.assignmentVersion(assignments.map((a) => a.classSectionId), dto.subject_id),
              providerAccountRef,
            });
    }
    if (!lesson) throw L.lessonAlreadyScheduled('unknown');
    const state = await this.reconcile(lesson, tenantId);
    return L.toLessonView(lesson, state, await J.countAudience(this.prisma, scope));
  }

  /** Create-or-reconcile through the durable effect; a timeout stays indeterminate; reconciled releases held callbacks. */
  private async reconcile(lesson: L.ExistingLesson, tenantId: string): Promise<ProviderSessionState | null> {
    const session = await L.loadLessonSession(this.prisma, lesson, tenantId);
    if (!session) return null;
    const interval = { startsAt: lesson.starts_at, endsAt: lesson.ends_at };
    const state = await L.driveProviderEffect(this.prisma, this.adapter, session, interval);
    if (state === 'indeterminate') this.logger.warn(`${VIDEO_SIGNALS.sessionIndeterminateAge} session=${session.id}`);
    if (state === 'reconciled') await releaseHeldAfterReconcile(this.prisma, this.audit, this.callbacks, this.logger, session);
    return state;
  }

  async list(actor: L.LmsVideoActor, query: D.LmsVideoLessonsListQueryDto): Promise<D.LmsVideoLessonsPageResponseDto> {
    const limit = query.limit ?? 25;
    const assignments = await loadEffectiveTeachingAssignments(this.prisma, actor.tenantId, actor.actorId, actor.scope);
    const pairs = assignments.filter(
      (a): a is typeof a & { parentClassId: string; organizationId: string } =>
        !!a.parentClassId &&
        !!a.organizationId &&
        isLmsVideoProviderGranted(OPS.LESSON_LIST, rolesIn(actor.roleRows, a.organizationId)),
    );
    if (pairs.length === 0) return emptyCursorPage(limit);
    const organizationIds = [...new Set(pairs.map((p) => p.organizationId))];
    const where = {
      tenant_id: actor.tenantId,
      organization_id: { in: organizationIds },
      OR: pairs.map((p) => ({ organization_id: p.organizationId, class_id: p.parentClassId, subject_id: p.subjectId })),
    };
    const [total, rows] = await Promise.all([
      this.prisma.lms_lessons.count({ where }),
      this.prisma.lms_lessons.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
        select: L.LESSON_VIEW_SELECT,
      }),
    ]);
    const page = toCursorPage(rows, limit, total);
    const stateOf = await L.loadLessonStates(this.prisma, actor.tenantId, organizationIds, page.data);
    return { data: page.data.map((row) => L.toLessonView(row, stateOf(row), null)), meta: page.meta };
  }

  async join(
    actor: L.LmsVideoActor,
    lessonId: string,
    dto: D.LmsVideoLessonsJoinDto,
  ): Promise<D.LmsVideoLessonsJoinHandoffResponseDto> {
    const { tenantId, actorId } = actor;
    const lesson = await this.prisma.lms_lessons.findFirst({
      where: { id: lessonId, tenant_id: tenantId, status: 'scheduled', ...L.organizationScopeWhere(actor.scope) },
      select: { id: true, organization_id: true, class_id: true, subject_id: true, lesson_version: true, ends_at: true },
    });
    if (!lesson) throw L.lmsVideoNotFound();
    const organizationId = lesson.organization_id;
    const scope = { tenantId, organizationId, classId: lesson.class_id, subjectId: lesson.subject_id };
    const [facts, participant, session] = await Promise.all([
      L.loadVideoProfileFacts(this.prisma, tenantId, organizationId, 'join'),
      J.isCurrentParticipant(this.prisma, scope, actorId),
      L.loadLessonSession(this.prisma, lesson, tenantId),
    ]);
    const now = new Date();
    const refusal = evaluateJoin({
      operationEnabled:
        evaluateVideoOperation('join', facts).enabled &&
        isLmsVideoProviderGranted(OPS.LESSON_JOIN, rolesIn(actor.roleRows, organizationId)),
      isCurrentParticipant: participant,
      sessionState: (session?.reconciliation_state ?? null) as ProviderSessionState | null,
      lessonEndsAt: lesson.ends_at,
      now,
    });
    if (refusal || !session?.provider_session_ref) {
      const reason = refusal ?? 'session_not_reconciled';
      J.auditJoinDenied(this.audit, tenantId, actorId, reason);
      this.logger.warn(`${VIDEO_SIGNALS.joinDenied} reason=${reason}`);
      throw J.joinDenied(reason);
    }
    const expiresAt = J.joinExpiry(now);
    const sessionRef = { ...session, provider_session_ref: session.provider_session_ref };
    const handoffToken = await J.requestHandoff(this.adapter, sessionRef, actorId, expiresAt);
    await J.persistJoinGrant(this.prisma, this.audit, {
      tenantId,
      organizationId,
      sessionId: session.id,
      lessonId: lesson.id,
      actorId,
      intentId: dto.intent_id,
      handoffToken,
      issuedAt: now,
      expiresAt,
    });
    return { lesson_id: lesson.id, handoff_token: handoffToken, expires_at: expiresAt.toISOString(), single_use: true };
  }
}
