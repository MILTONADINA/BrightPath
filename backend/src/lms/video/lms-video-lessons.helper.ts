/**
 * BPB-LMS-VIDEO-PROVIDER FR-002 / US-72.2 - lesson scheduling primitives.
 *
 * Guards that deny before any domain read, the server-derived interval and
 * audience facts, the request digest, the durable provider effect and the
 * lesson view. Every Prisma query carries tenant_id AND organization_id
 * (Prisma connects as service_role and bypasses RLS).
 */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { isVideoOperationListedByReleaseProfile } from '../../common/capabilities/lms-video-provider.capabilities';
import {
  nextProviderAction,
  providerCorrelationKey,
  sessionStateAfterProviderCall,
  sha256Hex,
  type ProviderCallOutcome,
  type ProviderSessionState,
  type VideoOperation,
  type VideoProviderProfileFacts,
} from '../../common/graph-lms-video-provider-policy-helper';
import { tenantWallClockToUtc } from '../../common/tenant-timezone.util';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  scopeFromRoleRows,
  type ActorOrganizationScope,
  type ActorRoleRow,
} from '../../common/organization-scope.helper';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import type { VideoProviderAdapter } from '../../integrations/video-adapters/video-provider.adapter';
import type {
  LmsVideoLessonsLessonResponseDto,
  LmsVideoLessonsScheduleDto,
  LmsVideoMeetingState,
} from './dto/lms-video-lessons.dto';

/** The audience rule: current enrolment in a section of the lesson's class. */
export const LMS_VIDEO_AUDIENCE_RULE_VERSION = 'class-current-enrolment-v1';

/** Calendar version: Gregorian civil calendar under the running IANA tzdata. */
export function lmsVideoCalendarVersion(): string {
  return `gregorian:tzdata-${process.versions.tz ?? 'unknown'}`;
}

// ------------------------------------------------------------------ guards

export const LMS_VIDEO_OPERATION_KEY = 'lmsVideoOperation';
export const LmsVideoOperation = (operation: VideoOperation) =>
  SetMetadata(LMS_VIDEO_OPERATION_KEY, operation);

/**
 * FR-001 first layer: an operation the signed release profile does not list
 * answers the single disabled-operation response before any domain read. A
 * route that declares no operation fails closed. Logs the operation id only.
 */
@Injectable()
export class LmsVideoOperationGuard implements CanActivate {
  private readonly logger = new Logger(LmsVideoOperationGuard.name);
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<
      VideoOperation | undefined
    >(LMS_VIDEO_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    if (operation && isVideoOperationListedByReleaseProfile(operation))
      return true;
    this.logger.warn(
      `video operation not admitted: ${operation ?? 'undeclared'}`,
    );
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available.',
    );
  }
}

type HeaderRequest = {
  headers?: Record<string, string | string[] | undefined>;
};

export function readIdempotencyKey(req: HeaderRequest): string | null {
  const headers = req.headers ?? {};
  const raw = headers['idempotency-key'] ?? headers['x-idempotency-key'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/** Effectful video routes require the Idempotency-Key header (SECURITY_SPEC 1.5). */
@Injectable()
export class LmsVideoIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const key = readIdempotencyKey(
      context.switchToHttp().getRequest<HeaderRequest>(),
    );
    if (!key || key.length > 200) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_REQUIRED,
        'A valid Idempotency-Key header is required for this operation.',
      );
    }
    return true;
  }
}

// ------------------------------------------------------------------- actor

export interface LmsVideoActor {
  tenantId: string;
  actorId: string;
  roleRows: ActorRoleRow[];
  scope: ActorOrganizationScope;
}

/** Tenant and actor only from the verified JWT; scope only from route rows. */
export function lmsVideoActor(req: RoleScopedRequest): LmsVideoActor {
  const user = req.user as { sub?: string; tenant_id?: string } | undefined;
  const roleRows = req.authorizedRoleRows ?? [];
  return {
    tenantId: requireTenantId(user?.tenant_id),
    actorId: requireActorId(user?.sub),
    roleRows,
    scope: req.organizationScope ?? scopeFromRoleRows(roleRows),
  };
}

// ---------------------------------------------------------- interval facts

export interface LessonInterval {
  startsAt: Date;
  endsAt: Date;
}

/** School-local wall clock to instants in the school (tenant) IANA zone. */
export function lessonIntervalFromLocal(
  timezone: string,
  dto: Pick<
    LmsVideoLessonsScheduleDto,
    'local_date' | 'local_start_time' | 'local_end_time'
  >,
): LessonInterval {
  return {
    startsAt: tenantWallClockToUtc(
      timezone,
      `${dto.local_date}T${dto.local_start_time}`,
    ),
    endsAt: tenantWallClockToUtc(
      timezone,
      `${dto.local_date}T${dto.local_end_time}`,
    ),
  };
}

/** The semantic digest binding the Idempotency-Key, intent, actor and request. */
export function scheduleRequestDigest(input: {
  idempotencyKey: string;
  actorId: string;
  dto: LmsVideoLessonsScheduleDto;
}): string {
  const { dto } = input;
  return sha256Hex(
    JSON.stringify([
      'lms-video-lesson-schedule-v1',
      input.idempotencyKey,
      input.actorId,
      dto.intent_id,
      dto.class_id,
      dto.subject_id,
      dto.local_date,
      dto.local_start_time,
      dto.local_end_time,
    ]),
  );
}

/** Versions the exact assignment set that authorized the scheduling teacher. */
export function assignmentVersion(
  sectionIds: readonly string[],
  subjectId: string,
): string {
  return sha256Hex([...sectionIds].sort().join(',') + `|${subjectId}`);
}

// ------------------------------------------------------- profile evidence

/** The FR-001 evidence row for one operation, with the release-profile fact. */
export async function loadVideoProfileFacts(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  operation: VideoOperation,
): Promise<VideoProviderProfileFacts | null> {
  const row = await prisma.lms_video_provider_profiles.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId, operation },
  });
  if (!row) return null;
  return {
    ...row,
    operation,
    release_profile_lists_operation:
      isVideoOperationListedByReleaseProfile(operation),
  };
}

// --------------------------------------------------- durable provider effect

export interface ProviderSessionRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  idempotency_key: string;
  provider_account_ref: string;
  reconciliation_state: string;
  provider_session_ref: string | null;
}

async function callSafely(
  call: () => Promise<ProviderCallOutcome>,
): Promise<ProviderCallOutcome> {
  try {
    return await call();
  } catch {
    // An exception is an unknown outcome: indeterminate, never success.
    return { kind: 'timeout' };
  }
}

const PROVIDER_STATE: Record<ProviderCallOutcome['kind'], string> = {
  created: 'room_ready',
  found: 'room_ready',
  not_found: 'room_not_found',
  timeout: 'no_response',
  error: 'provider_error',
};

/**
 * Create or reconcile the one provider room for a session row. Only a pending
 * row may create, and only after a compare-and-set claims it as indeterminate
 * (write-ahead), so a crash, a lost response or a concurrent duplicate always
 * reconciles by the correlation key and never creates a second room.
 */
export async function driveProviderEffect(
  prisma: PrismaService,
  adapter: VideoProviderAdapter,
  session: ProviderSessionRow,
  interval: LessonInterval,
): Promise<ProviderSessionState> {
  const observed = session.reconciliation_state as ProviderSessionState;
  const action = nextProviderAction(observed);
  if (action === 'none') return observed;
  const scope = {
    id: session.id,
    tenant_id: session.tenant_id,
    organization_id: session.organization_id,
  };
  let from: ProviderSessionState = observed;
  if (action === 'create') {
    const claim = await prisma.lms_provider_sessions.updateMany({
      where: { ...scope, reconciliation_state: 'pending' },
      data: { reconciliation_state: 'indeterminate', updated_at: new Date() },
    });
    if (claim.count !== 1) return readSessionState(prisma, scope);
    from = 'indeterminate';
  }
  const outcome = await callSafely(() =>
    action === 'create'
      ? adapter.createRoom({
          accountRef: session.provider_account_ref,
          correlationKey: session.idempotency_key,
          startsAt: interval.startsAt,
          endsAt: interval.endsAt,
        })
      : adapter.findRoom(session.provider_account_ref, session.idempotency_key),
  );
  const next = sessionStateAfterProviderCall(outcome);
  const now = new Date();
  const data: Prisma.lms_provider_sessionsUpdateManyMutationInput = {
    reconciliation_state: next,
    provider_state: PROVIDER_STATE[outcome.kind],
    last_reconciled_at: now,
    updated_at: now,
  };
  if (outcome.kind === 'created' || outcome.kind === 'found') {
    data.provider_session_ref = outcome.providerSessionRef;
  }
  const written = await prisma.lms_provider_sessions.updateMany({
    where: { ...scope, reconciliation_state: from },
    data,
  });
  return written.count === 1 ? next : readSessionState(prisma, scope);
}

async function readSessionState(
  prisma: PrismaService,
  scope: { id: string; tenant_id: string; organization_id: string },
): Promise<ProviderSessionState> {
  const row = await prisma.lms_provider_sessions.findFirst({
    where: scope,
    select: { reconciliation_state: true },
  });
  return (row?.reconciliation_state ?? 'indeterminate') as ProviderSessionState;
}

// -------------------------------------------------------------------- view

export function meetingStateOf(
  state: ProviderSessionState | null,
): LmsVideoMeetingState {
  if (state === 'reconciled') return 'ready';
  if (state === 'failed') return 'unavailable';
  return 'creating';
}

const localParts = (instant: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
};

export interface LessonRow {
  id: string;
  class_id: string;
  subject_id: string;
  lesson_version: number;
  status: string;
  starts_at: Date;
  ends_at: Date;
  school_timezone: string;
  created_at: Date;
}

/** Projection whitelist: no provider id, join material or recording location. */
export function toLessonView(
  row: LessonRow,
  state: ProviderSessionState | null,
  audienceSize: number | null,
): LmsVideoLessonsLessonResponseDto {
  const start = localParts(row.starts_at, row.school_timezone);
  const end = localParts(row.ends_at, row.school_timezone);
  return {
    id: row.id,
    class_id: row.class_id,
    subject_id: row.subject_id,
    lesson_version: row.lesson_version,
    status: row.status,
    starts_at: row.starts_at.toISOString(),
    ends_at: row.ends_at.toISOString(),
    school_timezone: row.school_timezone,
    local_date: start.date,
    local_start_time: start.time,
    local_end_time: end.time,
    meeting_state: meetingStateOf(state),
    audience_size: audienceSize,
    created_at: row.created_at.toISOString(),
  };
}

export const LESSON_VIEW_SELECT = {
  id: true,
  class_id: true,
  subject_id: true,
  lesson_version: true,
  status: true,
  starts_at: true,
  ends_at: true,
  school_timezone: true,
  created_at: true,
} as const;

// ------------------------------------------------------------ schedule store

/** Explicit school predicate from the route-authorizing scope (never a wildcard). */
export function organizationScopeWhere(scope: ActorOrganizationScope): {
  organization_id?: { in: string[] };
} {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/** Unknown, foreign-tenant and foreign-school resources look alike (404). */
export function lmsVideoNotFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Lesson not found');
}

/** The class anchor in the caller's tenant and school scope, or 404. */
export async function resolveClassSchool(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  classId: string,
): Promise<string> {
  const klass = await prisma.classes.findFirst({
    where: {
      id: classId,
      tenant_id: tenantId,
      ...organizationScopeWhere(scope),
    },
    select: { organization_id: true },
  });
  if (!klass) throw lmsVideoNotFound();
  return klass.organization_id;
}

/** 403 for a disabled operation, a missing grant or a stale teacher; 400 for a bad interval. */
export function scheduleRefusal(
  refusal:
    | 'operation_disabled'
    | 'capability_missing'
    | 'assignment_not_current'
    | 'interval_invalid',
): DomainException {
  if (refusal === 'interval_invalid') {
    return new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'The lesson must end after it starts on the same school-local day.',
    );
  }
  if (refusal === 'capability_missing') {
    return new DomainException(
      ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED,
      'You cannot schedule this lesson.',
    );
  }
  return new DomainException(
    ErrorCode.AUTH_ROLE_INSUFFICIENT,
    'You cannot schedule this lesson.',
    {
      reason:
        refusal === 'operation_disabled' ? 'not_available' : 'not_authorized',
    },
  );
}

export function lessonAlreadyScheduled(lessonId: string): DomainException {
  return new DomainException(
    ErrorCode.LMS_VIDEO_LESSON_ALREADY_SCHEDULED,
    'This lesson is already scheduled.',
    { lesson_id: lessonId },
  );
}

export interface ExistingLesson extends LessonRow {
  organization_id: string;
  intent_id: string;
  request_digest: string;
}

const EXISTING_SELECT = {
  ...LESSON_VIEW_SELECT,
  organization_id: true,
  intent_id: true,
  request_digest: true,
} as const;

/** The lesson for this intent, else the one for this lesson version, in scope. */
export async function findExistingLesson(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  intentId: string,
  versionKey: string,
): Promise<ExistingLesson | null> {
  const where = { tenant_id: tenantId, organization_id: organizationId };
  return (
    (await prisma.lms_lessons.findFirst({
      where: { ...where, intent_id: intentId },
      select: EXISTING_SELECT,
    })) ??
    (await prisma.lms_lessons.findFirst({
      where: { ...where, lesson_version_key: versionKey },
      select: EXISTING_SELECT,
    }))
  );
}

export interface NewLessonInput {
  tenantId: string;
  organizationId: string;
  classId: string;
  subjectId: string;
  actorId: string;
  intentId: string;
  requestDigest: string;
  versionKey: string;
  interval: LessonInterval;
  timezone: string;
  assignmentVersion: string;
  providerAccountRef: string;
}

/**
 * Lesson, its one pending provider session and the audit fact commit together.
 * Returns null when a concurrent duplicate won the unique intent/version key.
 */
export async function createLessonWithSession(
  prisma: PrismaService,
  audit: AuditService,
  input: NewLessonInput,
): Promise<ExistingLesson | null> {
  const lessonId = randomUUID();
  try {
    return await prisma.$transaction(async (tx) => {
      const lesson = await tx.lms_lessons.create({
        data: {
          id: lessonId,
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          class_id: input.classId,
          subject_id: input.subjectId,
          lesson_version: 1,
          lesson_version_key: input.versionKey,
          starts_at: input.interval.startsAt,
          ends_at: input.interval.endsAt,
          school_timezone: input.timezone,
          calendar_version: lmsVideoCalendarVersion(),
          audience_rule_version: LMS_VIDEO_AUDIENCE_RULE_VERSION,
          scheduling_teacher_id: input.actorId,
          assignment_version: input.assignmentVersion,
          intent_id: input.intentId,
          request_digest: input.requestDigest,
        },
        select: EXISTING_SELECT,
      });
      await tx.lms_provider_sessions.create({
        data: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          lesson_id: lessonId,
          lesson_version: 1,
          idempotency_key: providerCorrelationKey(lessonId, 1),
          provider_account_ref: input.providerAccountRef,
        },
      });
      await audit.logAwait(
        {
          tenantId: input.tenantId,
          userId: input.actorId,
          action: 'CREATE',
          resourceType: 'LmsLesson',
          resourceId: lessonId,
          schoolId: input.organizationId,
          changes: { event: 'lesson_scheduled', lesson_version: 1 },
        },
        { tx },
      );
      return lesson;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return null;
    }
    throw error;
  }
}

/** The provider session for the lesson's current version, in scope. */
export function loadLessonSession(
  prisma: PrismaService,
  lesson: { id: string; organization_id: string; lesson_version: number },
  tenantId: string,
): Promise<ProviderSessionRow | null> {
  return prisma.lms_provider_sessions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: lesson.organization_id,
      lesson_id: lesson.id,
      lesson_version: lesson.lesson_version,
    },
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      idempotency_key: true,
      provider_account_ref: true,
      reconciliation_state: true,
      provider_session_ref: true,
    },
  });
}

/** Denials are recorded without protected identifiers or payloads. */
export function auditScheduleDenied(
  audit: AuditService,
  tenantId: string,
  actorId: string,
  reason: string,
): void {
  audit.log({
    tenantId,
    userId: actorId,
    action: 'READ',
    resourceType: 'LmsLesson',
    changes: { event: 'lesson_schedule_denied', reason },
  });
}

/** Session state per listed lesson (bounded by the page size). */
export async function loadLessonStates(
  prisma: PrismaService,
  tenantId: string,
  organizationIds: string[],
  rows: ReadonlyArray<{ id: string; lesson_version: number }>,
): Promise<
  (row: { id: string; lesson_version: number }) => ProviderSessionState | null
> {
  const sessions = await prisma.lms_provider_sessions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: organizationIds },
      lesson_id: { in: rows.map((r) => r.id) },
    },
    take: 100,
    select: {
      lesson_id: true,
      lesson_version: true,
      reconciliation_state: true,
    },
  });
  return (row) =>
    (sessions.find(
      (s) => s.lesson_id === row.id && s.lesson_version === row.lesson_version,
    )?.reconciliation_state ?? null) as ProviderSessionState | null;
}
