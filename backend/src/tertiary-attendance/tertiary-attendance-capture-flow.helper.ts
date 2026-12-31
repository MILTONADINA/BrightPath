import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  type Logger,
} from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { TertiaryAttendanceCapability } from '../common/capabilities/tertiary-attendance.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertScopeCoversOrganization,
  rolesEffectiveInOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { requestActorId, requestTenantId } from '../common/request-identity';
import type { TertiaryAttendanceCaptureRecordResultDto } from './dto/capture-record.dto';
import type { TertiaryAttendanceCaptureRemarkViewDto } from './dto/capture-remark.dto';
import type { TertiaryAttendanceCaptureTimeDto } from './dto/capture-signal.dto';
import {
  buildCaptureTime,
  type CaptureTimeRecord,
} from './tertiary-attendance-capture-time.helper';
import type { CaptureMethod } from './tertiary-attendance-method-gate.helper';
import {
  remarkVisible,
  type DecisionState,
} from './tertiary-attendance-signal-decision.helper';
import type {
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';

/**
 * Capture-side flow for feature 85 (FR-006, FR-007, FR-010, US-85.5). Pure helpers
 * plus the fail-closed accessor for the store methods this lane needs beyond the
 * shared TertiaryAttendanceStore port. Order per route: admission (guard + service)
 * -> DTO (ValidationPipe) -> pure helper -> store port.
 */

/** Operations (capability ids) of the four capture routes. */
export const CAPTURE_OPERATIONS = {
  signal: 'tertiary.attendance.signal.submit',
  record: 'tertiary.attendance.record.commit',
  correction: 'tertiary.attendance.record.correct',
  remark: 'tertiary.attendance.remark.write',
} as const satisfies Record<string, TertiaryAttendanceCapability>;

/**
 * Coarse RolesGuard precondition only (it also stamps organizationScope). Authority is
 * the capability (deny-by-default, OWNER-GRANT-001 undecided) plus the assigned-lecturer
 * or exact-delegate relationship the store reports; role rank never authorises.
 */
export const TERTIARY_ATTENDANCE_CAPTURE_ROLES: AppRole[] = [
  APP_ROLES.PROFESSOR,
  APP_ROLES.ASSOCIATE_PROFESSOR,
  APP_ROLES.SENIOR_LECTURER,
  APP_ROLES.LECTURER,
  APP_ROLES.ASSISTANT_LECTURER,
  APP_ROLES.TUTORIAL_ASSISTANT,
  APP_ROLES.CHIEF_INSTRUCTOR,
  APP_ROLES.INSTRUCTOR,
];

/**
 * No sensitive-field capability exists in the capability vocabulary, so nobody may
 * write or read clinical remark content (Edge Cases: refused unless separately
 * authorised). Changing this needs a new capability and an owner decision.
 */
export const CAPTURE_VIEWER_MAY_READ_SENSITIVE = false;
export const CLINICAL_REMARK_PURPOSE = 'clinical';

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

export interface CaptureActor {
  readonly tenantId: string;
  readonly actorId: string;
  readonly scope: ActorOrganizationScope;
  /** Route-authorising (role, school) rows; reduced per target school. */
  readonly roleRows: NonNullable<RoleScopedRequest['authorizedRoleRows']>;
  readonly idempotencyKey: string;
}

/** Header first (platform standard), legacy X-Idempotency-Key second. */
export function captureActor(
  req: RoleScopedRequest,
  key: string | undefined,
  legacyKey: string | undefined,
): CaptureActor {
  const idempotencyKey = key ?? legacyKey;
  if (!idempotencyKey || !IDEMPOTENCY_KEY.test(idempotencyKey)) {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  return {
    tenantId: requestTenantId(req),
    actorId: requestActorId(req),
    scope: req.organizationScope ?? { tenantWide: false, organizationIds: [] },
    roleRows: req.authorizedRoleRows ?? [],
    idempotencyKey,
  };
}

/** Scope of one request: the caller's role rows must cover the named school leaf. */
export function captureScope(
  actor: CaptureActor,
  organizationId: string,
): { scope: TertiaryAttendanceScope; roles: string[] } {
  assertScopeCoversOrganization(actor.scope, organizationId);
  return {
    scope: { tenantId: actor.tenantId, organizationId },
    roles: rolesEffectiveInOrganization(actor.roleRows, organizationId),
  };
}

/** Unknown, foreign and unauthorised resources answer one identical body. */
export function hiddenResource(logger: Logger, operation: string): never {
  logger.warn(
    `attendance.authz_denied operation=${operation} reason_class=resource_hidden`,
  );
  throw new NotFoundException('Not found');
}

const REGISTERED_CODES: ReadonlySet<string> = new Set(Object.values(ErrorCode));

/** Typed refusal; nothing has been written when this throws. */
export function rejectCapture(
  code: ErrorCode | string,
  reason: string,
  message = 'Attendance capture rejected',
): never {
  if (REGISTERED_CODES.has(code)) {
    throw new DomainException(code as ErrorCode, message, { reason });
  }
  throw new ConflictException({ code, message, details: { reason } });
}

export function intentConflict(): never {
  throw new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This operation identity was already used for a different request',
  });
}

export function versionConflict(reason = 'base_mismatch'): never {
  rejectCapture(
    ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    reason,
    'Version conflict: reload and re-apply',
  );
}

/** FR-007: receipt time is the server clock; the device claim is provenance only. */
export function captureTimeOrReject(input: {
  capturedAtIso: string;
  receivedAtIso: string;
  timezone: string;
  calendarVersion: string;
  source: CaptureMethod;
}): CaptureTimeRecord {
  const time = buildCaptureTime(input);
  if (!time)
    rejectCapture(
      ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
      'capture_time_invalid',
    );
  return time;
}

export function toCaptureTimeView(
  t: CaptureTimeRecord,
): TertiaryAttendanceCaptureTimeDto {
  return {
    captured_at_utc: t.capturedAtUtc,
    received_at_utc: t.receivedAtUtc,
    local_date: t.localDate,
    local_time: t.localTime,
    timezone: t.timezone,
    calendar_version: t.calendarVersion,
    capture_source: t.captureProvenance.source as CaptureMethod,
    capture_authoritative: false,
    receipt_authoritative: true,
  };
}

// ---------------------------------------------------------------------------
// Store extension: methods this lane needs that the shared port does not declare.
// The integrator adds them to TertiaryAttendanceStore (abstract) and to
// DisabledTertiaryAttendanceStore (refusing). Until then the accessor refuses with
// TERTIARY_ATTENDANCE_DISABLED: fail closed, never a TypeError/500.
// ---------------------------------------------------------------------------

export interface CaptureSessionFacts {
  readonly sessionId: string;
  readonly timezone: string;
  readonly calendarVersion: string;
  /** Learner is in the current roster derived from same-leaf registrations. */
  readonly learnerOnRoster: boolean;
  /** Assigned lecturer or exact-capability delegate for this offering and session version. */
  readonly actorMayCapture: boolean;
}

export interface CaptureRemarkRow {
  readonly purpose: string;
  readonly audience: string;
  readonly text: string;
  readonly version: number;
  readonly retentionDays: number;
  readonly authorId: string;
}

export interface CaptureRecordRow {
  readonly recordId: string;
  readonly sessionId: string;
  readonly learnerId: string;
  readonly state: DecisionState;
  readonly version: number;
  readonly aggregateBaseVersion: number;
  readonly rosterVersion: number;
  readonly policyVersion: number;
  readonly intentId: string;
  readonly decidedBy: string;
  readonly supersedesVersion: number | null;
  readonly correctionReason: string | null;
  readonly timezone: string;
  readonly calendarVersion: string;
  readonly captureTime: CaptureTimeRecord;
  readonly remark: CaptureRemarkRow | null;
  /** Intents already applied to this record's remarks. */
  readonly remarkIntentIds?: readonly string[];
  /** Relationship facts for the acting principal (never role rank). */
  readonly actorMayCorrect: boolean;
  readonly actorMayWriteRemark: boolean;
}

export interface CaptureAuditFact {
  readonly action: string;
  readonly actorId: string;
  readonly resourceType: string;
}

export interface CaptureRecordWrite {
  /** Compare-and-set: the adapter commits only if the stored base still equals this. */
  readonly expectedBaseVersion: number;
  readonly nextBaseVersion: number;
  readonly learnerId: string;
  readonly state: DecisionState;
  readonly rosterVersion: number;
  readonly policyVersion: number;
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly decidedBy: string;
  readonly captureTime: CaptureTimeRecord;
  readonly audit: CaptureAuditFact;
}

export interface CaptureCorrectionWrite {
  readonly expectedVersion: number;
  readonly state: DecisionState;
  readonly reason: string;
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly correctedBy: string;
  readonly captureTime: CaptureTimeRecord;
  readonly audit: CaptureAuditFact;
}

export type CaptureWriteOutcome<T> =
  | { readonly status: 'committed'; readonly row: T }
  | { readonly status: 'version_conflict' }
  | { readonly status: 'intent_conflict' };

export interface TertiaryAttendanceCaptureStoreExtension {
  captureSessionFacts(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    actorId: string,
    learnerId: string,
  ): Promise<CaptureSessionFacts | null>;
  commitCaptureRecord(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    write: CaptureRecordWrite,
  ): Promise<CaptureWriteOutcome<CaptureRecordRow>>;
  captureRecord(
    scope: TertiaryAttendanceScope,
    recordId: string,
    actorId: string,
  ): Promise<CaptureRecordRow | null>;
  appendCaptureCorrection(
    scope: TertiaryAttendanceScope,
    recordId: string,
    write: CaptureCorrectionWrite,
  ): Promise<CaptureWriteOutcome<CaptureRecordRow>>;
}

const EXTENSION_METHODS: readonly (keyof TertiaryAttendanceCaptureStoreExtension)[] =
  [
    'captureSessionFacts',
    'commitCaptureRecord',
    'captureRecord',
    'appendCaptureCorrection',
  ];

export function captureStoreExtension(
  store: TertiaryAttendanceStore,
): TertiaryAttendanceCaptureStoreExtension {
  const candidate =
    store as unknown as Partial<TertiaryAttendanceCaptureStoreExtension>;
  for (const name of EXTENSION_METHODS) {
    if (typeof candidate[name] !== 'function') {
      throw new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
        'Tertiary course attendance is not enabled',
      );
    }
  }
  return candidate as TertiaryAttendanceCaptureStoreExtension;
}

export function unwrapWrite<T>(outcome: CaptureWriteOutcome<T>): T {
  if (outcome.status === 'version_conflict') versionConflict();
  if (outcome.status === 'intent_conflict') intentConflict();
  return outcome.row;
}

// ---------------------------------------------------------------------------
// Projections (remarkVisible applies to every read of a record or remark).
// ---------------------------------------------------------------------------

export function toRemarkView(
  remark: CaptureRemarkRow | null,
  viewerMayReadSensitive: boolean,
): TertiaryAttendanceCaptureRemarkViewDto | null {
  if (!remark || !remarkVisible(remark.purpose, viewerMayReadSensitive))
    return null;
  return {
    purpose: remark.purpose,
    audience: remark.audience,
    text: remark.text,
    version: remark.version,
    retention_days: remark.retentionDays,
    author_id: remark.authorId,
  };
}

export function toRecordResult(
  row: CaptureRecordRow,
  viewerMayReadSensitive: boolean,
): TertiaryAttendanceCaptureRecordResultDto {
  return {
    record_id: row.recordId,
    session_id: row.sessionId,
    learner_id: row.learnerId,
    state: row.state,
    version: row.version,
    aggregate_base_version: row.aggregateBaseVersion,
    roster_version: row.rosterVersion,
    policy_version: row.policyVersion,
    intent_id: row.intentId,
    decided_by: row.decidedBy,
    supersedes_version: row.supersedesVersion,
    correction_reason: row.correctionReason,
    capture_time: toCaptureTimeView(row.captureTime),
    remark: toRemarkView(row.remark, viewerMayReadSensitive),
  };
}
