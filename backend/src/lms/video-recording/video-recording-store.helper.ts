import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type { RecordingState } from '../../common/graph-lms-video-provider-policy-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { lessonNotFound } from './video-recording-authority.helper';

type Db = PrismaService | Prisma.TransactionClient;

/** The exact scope every recording row is predicated by after the lesson read. */
export interface RecordingLessonScope {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly lessonId: string;
  /** The lesson's scheduling teacher: the only possible host (Key Entities). */
  readonly hostUserId: string | null;
}

/** Tenant + school + lesson predicate for recording-partition rows. */
export function lessonRowWhere(scope: RecordingLessonScope) {
  return {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    lesson_id: scope.lessonId,
  };
}

/**
 * Reads the lesson inside the caller's granted scope. A tenant-wide grant still
 * predicates the tenant; a school grant also predicates the school. Unknown,
 * foreign and ungranted lessons answer the same 404.
 */
export async function findLessonInScope(
  db: Db,
  tenantId: string,
  lessonId: string,
  scope: ActorOrganizationScope | null,
): Promise<RecordingLessonScope> {
  if (!scope) throw lessonNotFound();
  if (!scope.tenantWide && scope.organizationIds.length === 0) {
    throw lessonNotFound();
  }
  const lesson = await db.lms_lessons.findFirst({
    where: {
      id: lessonId,
      tenant_id: tenantId,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: scope.organizationIds } }),
    },
    select: { id: true, organization_id: true, scheduling_teacher_id: true },
  });
  if (!lesson || !lesson.organization_id) throw lessonNotFound();
  return {
    tenantId,
    organizationId: lesson.organization_id,
    lessonId: lesson.id,
    hostUserId: lesson.scheduling_teacher_id ?? null,
  };
}

/** The latest grant for the lesson; a withdrawn latest grant is returned. */
export function latestAuthorization(db: Db, scope: RecordingLessonScope) {
  return db.lms_recording_authorizations.findFirst({
    where: lessonRowWhere(scope),
    orderBy: [{ granted_at: 'desc' }, { id: 'desc' }],
  });
}

/** The single active (`recording`) row for the lesson, if any. */
export function activeRecording(db: Db, scope: RecordingLessonScope) {
  return db.lms_recordings.findFirst({
    where: { ...lessonRowWhere(scope), state: 'recording' },
    orderBy: [{ started_at: 'desc' }, { id: 'desc' }],
  });
}

/** The most recent recording row for the lesson, in any state. */
export function latestRecording(db: Db, scope: RecordingLessonScope) {
  return db.lms_recordings.findFirst({
    where: lessonRowWhere(scope),
    orderBy: [{ started_at: 'desc' }, { id: 'desc' }],
  });
}

/**
 * Compare-and-set one recording's state inside the lesson scope. Returns true
 * only when exactly this row moved from `from`; a lost race returns false.
 */
export async function transitionRecording(
  tx: Prisma.TransactionClient,
  scope: RecordingLessonScope,
  recordingId: string,
  from: RecordingState,
  data: Prisma.lms_recordingsUpdateManyMutationInput,
): Promise<boolean> {
  const changed = await tx.lms_recordings.updateMany({
    where: { ...lessonRowWhere(scope), id: recordingId, state: from },
    data: { ...data, updated_at: new Date() },
  });
  return changed.count === 1;
}

export type RecordingAuditAction =
  | 'lms.recording.authorized'
  | 'lms.recording.started'
  | 'lms.recording.stopped'
  | 'lms.recording.withdrawn'
  | 'lms.recording.emergency_stopped'
  | 'lms.recording.quarantined';

/**
 * In-transaction audit row (Security: audit events). `changes` carries opaque
 * ids and vocabulary only: never a storage location, a reason text or a name.
 */
export function writeRecordingAudit(
  tx: Prisma.TransactionClient,
  scope: RecordingLessonScope,
  entry: {
    readonly actorId: string | null;
    readonly action: RecordingAuditAction;
    readonly resourceType: 'lms_recording' | 'lms_recording_authorization';
    readonly resourceId: string | null;
    readonly changes: Record<string, string | number | boolean | null>;
  },
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: scope.tenantId,
      school_id: scope.organizationId,
      user_id: entry.actorId,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId,
      changes: { lesson_id: scope.lessonId, ...entry.changes },
      status: 'success',
    },
  });
}
