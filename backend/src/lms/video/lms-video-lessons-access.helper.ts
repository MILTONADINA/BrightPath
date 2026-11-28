import {
  LMS_VIDEO_PROVIDER_OPERATIONS as OPS,
  isLmsVideoProviderGranted,
} from '../../common/capabilities/lms-video-provider.capabilities';
import {
  VIDEO_SIGNALS,
  evaluateJoin,
  evaluateVideoOperation,
  type ProviderSessionState,
} from '../../common/graph-lms-video-provider-policy-helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  emptyCursorPage,
  toCursorPage,
} from '../../common/keyset-pagination.helper';
import { rolesEffectiveInOrganization as rolesIn } from '../../common/organization-scope.helper';
import { loadEffectiveTeachingAssignments } from '../../teacher/teacher-effective-assignment.helper';
import type * as D from './dto/lms-video-lessons.dto';
import * as J from './lms-video-join.helper';
import * as L from './lms-video-lessons.helper';
import type { LmsVideoLessonDeps } from './lms-video-lessons-schedule.helper';

/** Body of LmsVideoLessonsService.list. */
export async function listVideoLessons(
  deps: LmsVideoLessonDeps,
  actor: L.LmsVideoActor,
  query: D.LmsVideoLessonsListQueryDto,
): Promise<D.LmsVideoLessonsPageResponseDto> {
  const limit = query.limit ?? 25;
  const assignments = await loadEffectiveTeachingAssignments(
    deps.prisma,
    actor.tenantId,
    actor.actorId,
    actor.scope,
  );
  const pairs = assignments.filter(
    (a): a is typeof a & { parentClassId: string; organizationId: string } =>
      !!a.parentClassId &&
      !!a.organizationId &&
      isLmsVideoProviderGranted(
        OPS.LESSON_LIST,
        rolesIn(actor.roleRows, a.organizationId),
      ),
  );
  if (pairs.length === 0) return emptyCursorPage(limit);
  const organizationIds = [...new Set(pairs.map((p) => p.organizationId))];
  const where = {
    tenant_id: actor.tenantId,
    organization_id: { in: organizationIds },
    OR: pairs.map((p) => ({
      organization_id: p.organizationId,
      class_id: p.parentClassId,
      subject_id: p.subjectId,
    })),
  };
  const [total, rows] = await Promise.all([
    deps.prisma.lms_lessons.count({ where }),
    deps.prisma.lms_lessons.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
      select: L.LESSON_VIEW_SELECT,
    }),
  ]);
  const page = toCursorPage(rows, limit, total);
  const stateOf = await L.loadLessonStates(
    deps.prisma,
    actor.tenantId,
    organizationIds,
    page.data,
  );
  return {
    data: page.data.map((row) => L.toLessonView(row, stateOf(row), null)),
    meta: page.meta,
  };
}

/** Body of LmsVideoLessonsService.join. */
export async function joinVideoLesson(
  deps: LmsVideoLessonDeps,
  actor: L.LmsVideoActor,
  lessonId: string,
  dto: D.LmsVideoLessonsJoinDto,
): Promise<D.LmsVideoLessonsJoinHandoffResponseDto> {
  const { tenantId, actorId } = actor;
  const lesson = await deps.prisma.lms_lessons.findFirst({
    where: {
      id: lessonId,
      tenant_id: tenantId,
      status: 'scheduled',
      ...L.organizationScopeWhere(actor.scope),
    },
    select: {
      id: true,
      organization_id: true,
      class_id: true,
      subject_id: true,
      lesson_version: true,
      ends_at: true,
    },
  });
  if (!lesson) throw L.lmsVideoNotFound();
  const organizationId = lesson.organization_id;
  const scope = {
    tenantId,
    organizationId,
    classId: lesson.class_id,
    subjectId: lesson.subject_id,
  };
  const [facts, participant, session] = await Promise.all([
    L.loadVideoProfileFacts(deps.prisma, tenantId, organizationId, 'join'),
    J.isCurrentParticipant(deps.prisma, scope, actorId),
    L.loadLessonSession(deps.prisma, lesson, tenantId),
  ]);
  const now = new Date();
  const refusal = evaluateJoin({
    operationEnabled:
      evaluateVideoOperation('join', facts).enabled &&
      isLmsVideoProviderGranted(
        OPS.LESSON_JOIN,
        rolesIn(actor.roleRows, organizationId),
      ),
    isCurrentParticipant: participant,
    sessionState: (session?.reconciliation_state ??
      null) as ProviderSessionState | null,
    lessonEndsAt: lesson.ends_at,
    now,
  });
  if (refusal || !session?.provider_session_ref) {
    const reason = refusal ?? 'session_not_reconciled';
    J.auditJoinDenied(deps.audit, tenantId, actorId, reason);
    deps.logger.warn(`${VIDEO_SIGNALS.joinDenied} reason=${reason}`);
    throw J.joinDenied(reason);
  }
  const expiresAt = J.joinExpiry(now);
  const sessionRef = {
    ...session,
    provider_session_ref: session.provider_session_ref,
  };
  const handoffToken = await J.requestHandoff(
    deps.adapter,
    sessionRef,
    actorId,
    expiresAt,
  );
  await J.persistJoinGrant(deps.prisma, deps.audit, {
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
  return {
    lesson_id: lesson.id,
    handoff_token: handoffToken,
    expires_at: expiresAt.toISOString(),
    single_use: true,
  };
}
