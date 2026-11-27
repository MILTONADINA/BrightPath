import { Logger } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import {
  LMS_VIDEO_PROVIDER_OPERATIONS as OPS,
  isLmsVideoProviderGranted,
} from '../../common/capabilities/lms-video-provider.capabilities';
import {
  VIDEO_SIGNALS,
  decideScheduleReplay,
  evaluateScheduleAuthority,
  evaluateVideoOperation,
  lessonVersionKey,
  type ProviderSessionState,
} from '../../common/graph-lms-video-provider-policy-helper';
import { rolesEffectiveInOrganization as rolesIn } from '../../common/organization-scope.helper';
import { resolveTenantTimezone } from '../../common/tenant-timezone.util';
import type { VideoProviderAdapter } from '../../integrations/video-adapters/video-provider.adapter';
import { LmsVideoWebhookService } from '../../integrations/lms-video-webhook.service';
import { PrismaService } from '../../prisma/prisma.service';
import type * as D from './dto/lms-video-lessons.dto';
import * as J from './lms-video-join.helper';
import * as L from './lms-video-lessons.helper';
import { releaseHeldAfterReconcile } from './lms-video-release-held.helper';

/** The collaborators LmsVideoLessonsService passes to its route helpers. */
export interface LmsVideoLessonDeps {
  prisma: PrismaService;
  audit: AuditService;
  adapter: VideoProviderAdapter;
  callbacks: LmsVideoWebhookService;
  logger: Logger;
}

/** Body of LmsVideoLessonsService.schedule. */
export async function scheduleVideoLesson(
  deps: LmsVideoLessonDeps,
  actor: L.LmsVideoActor,
  idempotencyKey: string,
  dto: D.LmsVideoLessonsScheduleDto,
): Promise<D.LmsVideoLessonsLessonResponseDto> {
  const { tenantId, actorId } = actor;
  const organizationId = await L.resolveClassSchool(
    deps.prisma,
    tenantId,
    actor.scope,
    dto.class_id,
  );
  const scope = {
    tenantId,
    organizationId,
    classId: dto.class_id,
    subjectId: dto.subject_id,
  };
  const [facts, assignments, timezone] = await Promise.all([
    L.loadVideoProfileFacts(deps.prisma, tenantId, organizationId, 'schedule'),
    J.currentAssignmentsFor(deps.prisma, scope, actorId),
    resolveTenantTimezone(deps.prisma, tenantId),
  ]);
  const interval = L.lessonIntervalFromLocal(timezone, dto);
  const refusal = evaluateScheduleAuthority({
    operationEnabled: evaluateVideoOperation('schedule', facts).enabled,
    hasCapability: isLmsVideoProviderGranted(
      OPS.LESSON_SCHEDULE,
      rolesIn(actor.roleRows, organizationId),
    ),
    assignmentCurrent: assignments.length > 0,
    ...interval,
  });
  if (refusal || !facts?.account_ref) {
    L.auditScheduleDenied(
      deps.audit,
      tenantId,
      actorId,
      refusal ?? 'operation_disabled',
    );
    throw L.scheduleRefusal(refusal ?? 'operation_disabled');
  }
  const providerAccountRef = facts.account_ref;
  const digest = L.scheduleRequestDigest({ idempotencyKey, actorId, dto });
  const versionKey = lessonVersionKey({
    ...scope,
    classSectionId: dto.class_id,
    ...interval,
    timezone,
  });
  let lesson: L.ExistingLesson | null = null;
  // Two passes: a concurrent duplicate that wins the unique key is re-read and replayed.
  for (let attempt = 0; attempt < 2 && !lesson; attempt += 1) {
    const existing = await L.findExistingLesson(
      deps.prisma,
      tenantId,
      organizationId,
      dto.intent_id,
      versionKey,
    );
    const verdict = decideScheduleReplay(existing, {
      intent_id: dto.intent_id,
      request_digest: digest,
    });
    if (verdict === 'already_scheduled' && existing)
      throw L.lessonAlreadyScheduled(existing.id);
    lesson =
      verdict === 'replay'
        ? existing
        : await L.createLessonWithSession(deps.prisma, deps.audit, {
            ...scope,
            actorId,
            intentId: dto.intent_id,
            requestDigest: digest,
            versionKey,
            interval,
            timezone,
            assignmentVersion: L.assignmentVersion(
              assignments.map((a) => a.classSectionId),
              dto.subject_id,
            ),
            providerAccountRef,
          });
  }
  if (!lesson) throw L.lessonAlreadyScheduled('unknown');
  const state = await reconcileVideoLesson(deps, lesson, tenantId);
  return L.toLessonView(
    lesson,
    state,
    await J.countAudience(deps.prisma, scope),
  );
}

/** Create-or-reconcile through the durable effect; a timeout stays indeterminate; reconciled releases held callbacks. */
export async function reconcileVideoLesson(
  deps: LmsVideoLessonDeps,
  lesson: L.ExistingLesson,
  tenantId: string,
): Promise<ProviderSessionState | null> {
  const session = await L.loadLessonSession(deps.prisma, lesson, tenantId);
  if (!session) return null;
  const interval = { startsAt: lesson.starts_at, endsAt: lesson.ends_at };
  const state = await L.driveProviderEffect(
    deps.prisma,
    deps.adapter,
    session,
    interval,
  );
  if (state === 'indeterminate')
    deps.logger.warn(
      `${VIDEO_SIGNALS.sessionIndeterminateAge} session=${session.id}`,
    );
  if (state === 'reconciled')
    await releaseHeldAfterReconcile(
      deps.prisma,
      deps.audit,
      deps.callbacks,
      deps.logger,
      session,
    );
  return state;
}
