/**
 * BPB-LMS-VIDEO-PROVIDER FR-002 / US-72.2 - audience and personal joins.
 *
 * The audience is server-derived from current membership and re-checked at
 * every join; the client never supplies it. A join grant is bound to one
 * participant and one provider session, expires within
 * JOIN_GRANT_MAX_TTL_SECONDS, is single-use, and only its hash is stored.
 * Every query carries tenant_id AND organization_id (service_role bypasses RLS).
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  JOIN_GRANT_MAX_TTL_SECONDS,
  hashCapability,
  joinGrantExpiry,
  sha256Hex,
  type JoinRefusal,
} from '../../common/graph-lms-video-provider-policy-helper';
import { ACTIVE_ENROLLMENT_STATUSES } from '../../students/enrollment-status';
import {
  loadEffectiveTeachingAssignments,
  type EffectiveTeachingAssignment,
} from '../../teacher/teacher-effective-assignment.helper';
import type { AuditService } from '../../audit/audit.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { VideoProviderAdapter } from '../../integrations/video-adapters/video-provider.adapter';

export interface LessonScope {
  tenantId: string;
  organizationId: string;
  classId: string;
  subjectId: string;
}

/** Current enrolment in any section of the lesson's class, in the same school. */
function audienceWhere(scope: LessonScope): Prisma.studentsWhereInput {
  return {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    deleted_at: null,
    current_status: 'active',
    student_enrollments: {
      some: {
        tenant_id: scope.tenantId,
        deleted_at: null,
        status: { in: [...ACTIVE_ENROLLMENT_STATUSES] },
        class_sections: { tenant_id: scope.tenantId, class_id: scope.classId },
      },
    },
  };
}

/** Bounded count of the derived audience (no rows leave the database). */
export function countAudience(
  prisma: PrismaService,
  scope: LessonScope,
): Promise<number> {
  return prisma.students.count({ where: audienceWhere(scope) });
}

/** The teacher's current assignments for exactly this class and subject. */
export async function currentAssignmentsFor(
  prisma: PrismaService,
  scope: LessonScope,
  actorId: string,
): Promise<EffectiveTeachingAssignment[]> {
  const all = await loadEffectiveTeachingAssignments(
    prisma,
    scope.tenantId,
    actorId,
    {
      tenantWide: false,
      organizationIds: [scope.organizationId],
    },
  );
  return all.filter(
    (a) =>
      a.parentClassId === scope.classId &&
      a.subjectId === scope.subjectId &&
      a.organizationId === scope.organizationId,
  );
}

/** Re-checked at every join: a current learner of the class or its current teacher. */
export async function isCurrentParticipant(
  prisma: PrismaService,
  scope: LessonScope,
  actorId: string,
): Promise<boolean> {
  const learner = await prisma.students.findFirst({
    where: { ...audienceWhere(scope), profile_id: actorId },
    select: { id: true },
  });
  if (learner) return true;
  return (await currentAssignmentsFor(prisma, scope, actorId)).length > 0;
}

const JOIN_REASON: Record<JoinRefusal | 'intent_already_used', string> = {
  operation_disabled: 'not_available',
  not_a_participant: 'not_a_participant',
  session_not_reconciled: 'not_available',
  lesson_ended: 'lesson_ended',
  intent_already_used: 'intent_already_used',
};

/** The single join refusal; the reason is a closed, non-identifying vocabulary. */
export function joinDenied(
  reason: JoinRefusal | 'intent_already_used',
): DomainException {
  return new DomainException(
    ErrorCode.LMS_VIDEO_JOIN_DENIED,
    'You cannot join this lesson.',
    {
      reason: JOIN_REASON[reason],
    },
  );
}

/** Opaque, non-identifying key the provider sees for this participant and session. */
export function participantKey(sessionId: string, actorId: string): string {
  return sha256Hex(`lms-video-participant-v1:${sessionId}:${actorId}`).slice(
    0,
    40,
  );
}

export function joinExpiry(now: Date): Date {
  return joinGrantExpiry(now, JOIN_GRANT_MAX_TTL_SECONDS);
}

export interface JoinGrantInput {
  tenantId: string;
  organizationId: string;
  sessionId: string;
  lessonId: string;
  actorId: string;
  intentId: string;
  handoffToken: string;
  issuedAt: Date;
  expiresAt: Date;
}

/**
 * Persist the hash of the handoff with its audit fact in one transaction. A
 * reused intent is refused (the handoff was returned once and is never stored
 * in plain text, so it cannot be replayed).
 */
export async function persistJoinGrant(
  prisma: PrismaService,
  audit: AuditService,
  input: JoinGrantInput,
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      const grant = await tx.lms_join_grants.create({
        data: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          session_id: input.sessionId,
          participant_user_id: input.actorId,
          capability_hash: hashCapability(input.handoffToken),
          intent_id: input.intentId,
          issued_at: input.issuedAt,
          expires_at: input.expiresAt,
        },
        select: { id: true },
      });
      await audit.logAwait(
        {
          tenantId: input.tenantId,
          userId: input.actorId,
          action: 'CREATE',
          resourceType: 'LmsJoinGrant',
          resourceId: grant.id,
          schoolId: input.organizationId,
          changes: {
            event: 'join_issued',
            lesson_id: input.lessonId,
            expires_at: input.expiresAt.toISOString(),
          },
        },
        { tx },
      );
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw joinDenied('intent_already_used');
    }
    throw error;
  }
}

/** Denials are recorded without protected identifiers or payloads. */
export function auditJoinDenied(
  audit: AuditService,
  tenantId: string,
  actorId: string,
  reason: string,
): void {
  audit.log({
    tenantId,
    userId: actorId,
    action: 'READ',
    resourceType: 'LmsJoinGrant',
    changes: { event: 'join_denied', reason },
  });
}

/**
 * Ask the adapter for the participant's handoff. A failure for one recipient
 * creates no room and claims nothing about the meeting; the recipient may
 * request a new join.
 */
export async function requestHandoff(
  adapter: VideoProviderAdapter,
  session: {
    id: string;
    provider_account_ref: string;
    provider_session_ref: string;
  },
  actorId: string,
  expiresAt: Date,
): Promise<string> {
  const handoff = await adapter
    .issueParticipantHandoff({
      accountRef: session.provider_account_ref,
      providerSessionRef: session.provider_session_ref,
      participantKey: participantKey(session.id, actorId),
      expiresAt,
    })
    .catch(() => ({ kind: 'error' as const }));
  if (handoff.kind !== 'issued') {
    throw new DomainException(
      ErrorCode.NOTIFICATION_DELIVERY_FAILED,
      'Your join could not be prepared. Try again.',
    );
  }
  return handoff.handoffToken;
}
