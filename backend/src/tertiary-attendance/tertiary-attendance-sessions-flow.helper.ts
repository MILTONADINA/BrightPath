import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  rolesEffectiveInOrganization,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import type {
  TertiaryAttendanceDraftSessionDto,
  TertiaryAttendancePublicationResponseDto,
  TertiaryAttendanceSessionBatchDraftDto,
  TertiaryAttendanceSessionBatchPublishDto,
  TertiaryAttendanceSessionBatchResponseDto,
} from './dto/session-batch.dto';
import { TertiaryAttendanceMigrationProposalDto } from './dto/migration-proposal.dto';
import {
  TERTIARY_ATTENDANCE_PAGE_DEFAULT,
  TERTIARY_ATTENDANCE_PAGE_MAX,
  type TertiaryAttendanceRosterLearnerDto,
  type TertiaryAttendanceSessionViewDto,
} from './dto/session-query.dto';
import type { TertiaryAttendanceSessionVersionDto } from './dto/session-correction.dto';
import {
  batchPublicationOutcome,
  IDEMPOTENCY_REUSE_CODE,
  supersedePublication,
  visiblePublication,
  type BatchOutcome,
  type BatchRequest,
  type PublicationVersion,
} from './tertiary-attendance-batch.helper';
import { assertAssignmentsHeld } from './tertiary-attendance-lecturer.helper';
import type { SessionVersion } from './tertiary-attendance-lifecycle.helper';
import {
  migrationScopeSafe,
  type MigrationProposal,
  type MigrationScopeVerdict,
} from './tertiary-attendance-migration-scope.helper';
import {
  durationMinutes,
  sessionVersionValid,
  type StaffAssignmentFacts,
} from './tertiary-attendance-session-version.helper';
import type {
  TertiaryAttendanceDraftSession,
  TertiaryAttendancePublishedSessionRow,
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
  TertiaryAttendanceStoredBatch,
} from './tertiary-attendance-store.port';
import type { UnitResolution } from './tertiary-attendance-unit-policy.helper';

/** Server-derived caller context: tenant from the JWT, leaf from the DTO, roles in that leaf. */
export interface TertiaryAttendanceActor {
  readonly scope: TertiaryAttendanceScope;
  readonly actorId: string;
  readonly roles: readonly string[];
}

export function tertiaryAttendanceActor(
  req: RoleScopedRequest,
  organizationId: string,
): TertiaryAttendanceActor {
  const tenantId = requestTenantId(req);
  const actorId = requestActorId(req);
  // A school outside the caller's role rows gets the same refusal whether or
  // not it exists (resource opacity across leaves).
  if (!scopeCoversOrganization(requestRoleScope(req), organizationId)) {
    throw new ForbiddenException('Not authorised for this school');
  }
  return Object.freeze({
    scope: Object.freeze({ tenantId, organizationId }),
    actorId,
    roles: Object.freeze(
      rolesEffectiveInOrganization(
        req.authorizedRoleRows ?? [],
        organizationId,
      ),
    ),
  });
}

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

/** Every effectful operation of this feature requires the header (no exemption). */
export function requireTertiaryAttendanceIdempotencyKey(key?: string): string {
  if (!key || !IDEMPOTENCY_KEY.test(key)) {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  return key;
}

export function boundedTertiaryAttendanceLimit(limit?: number): number {
  const n = Number(limit) || TERTIARY_ATTENDANCE_PAGE_DEFAULT;
  return Math.min(Math.max(1, Math.trunc(n)), TERTIARY_ATTENDANCE_PAGE_MAX);
}

export function tertiaryAttendanceDigest(
  namespace: string,
  value: unknown,
): string {
  return idempotencyFingerprint(`tertiary-attendance-${namespace}-v1`, value);
}

/** Map a helper outcome to its typed refusal; returns only for create/replay. */
export function assertBatchOutcome(
  outcome: BatchOutcome,
): Extract<BatchOutcome, { kind: 'create' | 'replay' }> {
  if (outcome.kind === 'idempotency_conflict') {
    throw new ConflictException({
      code: IDEMPOTENCY_REUSE_CODE,
      message:
        'This idempotency key is already bound to different request content.',
    });
  }
  if (outcome.kind === 'version_conflict') {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
      'The timetable version changed; review and draft against the current version',
    );
  }
  return outcome;
}

export function draftSessionsFromDto(
  dto: TertiaryAttendanceSessionBatchDraftDto,
): TertiaryAttendanceDraftSession[] {
  return dto.sessions.map((s: TertiaryAttendanceDraftSessionDto) => ({
    sessionKind: s.session_kind,
    staffAssignmentId: s.staff_assignment_id,
    version: {
      offeringId: dto.offering_id,
      periodId: dto.period_id,
      startsAtIso: s.starts_at,
      endsAtIso: s.ends_at,
      timezone: s.timezone,
      calendarVersion: s.calendar_version,
      roomId: s.room_id ?? null,
      staffId: s.staff_id,
      timetableVersion: dto.timetable_version,
    },
  }));
}

/**
 * FR-004: every session version is checked against the CURRENT scoped offering
 * and staff assignment, at draft and again at publication (a timezone,
 * calendar or assignment change after drafting is refused, never trusted).
 */
export async function assertSessionVersionsValid(
  store: Pick<TertiaryAttendanceStore, 'offeringFacts' | 'staffAssignment'>,
  scope: TertiaryAttendanceScope,
  offeringId: string,
  periodId: string,
  sessions: readonly TertiaryAttendanceDraftSession[],
): Promise<void> {
  const offering = await store.offeringFacts(scope, offeringId, periodId);
  const assignments = new Map<string, StaffAssignmentFacts | null>();
  for (const id of new Set(sessions.map((s) => s.staffAssignmentId))) {
    assignments.set(id, await store.staffAssignment(scope, id));
  }
  const invalid = sessions
    .map((s, index) => ({
      index,
      verdict: sessionVersionValid(
        s.version,
        offering,
        assignments.get(s.staffAssignmentId) ?? null,
      ),
    }))
    .filter((r) => !r.verdict.valid)
    .map((r) => ({ index: r.index, violations: r.verdict.violations }));
  if (invalid.length > 0) {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
      'One or more session versions are inconsistent',
      { sessions: invalid },
    );
  }
}

export function publicationRequest(
  batch: TertiaryAttendanceStoredBatch,
  dto: TertiaryAttendanceSessionBatchPublishDto,
  key: string,
): BatchRequest {
  return {
    idempotencyKey: key,
    offeringId: batch.offeringId,
    periodId: batch.periodId,
    timetableVersion: dto.timetable_version,
    payloadDigest: tertiaryAttendanceDigest('publish', {
      batch_id: batch.batchId,
      ...dto,
    }),
  };
}

/** Next lineage: prior live retained as superseded, the batch becomes the live version. */
export function nextPublicationLineage(
  versions: readonly PublicationVersion[],
  batchId: string,
): {
  lineage: PublicationVersion[];
  live: PublicationVersion | null;
  next: number;
} {
  const live = visiblePublication(versions);
  const next = versions.reduce((max, v) => Math.max(max, v.version), 0) + 1;
  const lineage = supersedePublication(
    versions,
    { batchId, version: next, status: 'published', deliveryByRecipient: {} },
    true,
  );
  return { lineage, live, next };
}

/** FR-008: a row is visible only when it belongs to the current published version. */
export function visibleSessionView(
  row: TertiaryAttendancePublishedSessionRow,
): TertiaryAttendanceSessionViewDto | null {
  const visible = visiblePublication(row.publications);
  if (!visible || visible.batchId !== row.batchId) return null;
  if (visible.version !== row.publicationVersion) return null;
  const v = row.version;
  return {
    session_id: row.sessionId,
    batch_id: row.batchId,
    publication_version: row.publicationVersion,
    offering_id: v.offeringId,
    period_id: v.periodId,
    starts_at: v.startsAtIso,
    ends_at: v.endsAtIso,
    duration_minutes: durationMinutes(v),
    timezone: v.timezone,
    calendar_version: v.calendarVersion,
    room_id: v.roomId,
    state: row.state,
  };
}

export function rosterLearnerView(
  learnerId: string,
  r: UnitResolution,
): TertiaryAttendanceRosterLearnerDto {
  if (r.status === 'pending_review') {
    return {
      learner_id: learnerId,
      unit_status: 'pending_review',
      unit: null,
      denominator: null,
      threshold: null,
      pending_reason: r.reason,
    };
  }
  return {
    learner_id: learnerId,
    unit_status: 'resolved',
    unit: r.unit,
    denominator: r.denominator,
    threshold: r.threshold,
    pending_reason: null,
  };
}

export function sessionVersionView(
  v: SessionVersion,
  retained: number,
): TertiaryAttendanceSessionVersionDto {
  return {
    session_id: v.sessionId,
    version: v.version,
    state: v.state,
    supersedes_version: v.supersedesVersion,
    changed_by: v.changedBy,
    reason: v.reason,
    changed_at: v.changedAtIso,
    retained_versions: retained,
  };
}

export function migrationProposalFromDto(
  dto: TertiaryAttendanceMigrationProposalDto,
): MigrationProposal {
  return {
    tables: dto.tables.map((t) => ({
      name: t.name,
      columns: t.columns,
      aggregate: t.aggregate,
    })),
    foreignKeys: dto.foreign_keys.map((fk) => ({
      fromTable: fk.from_table,
      toTable: fk.to_table,
      columns: fk.columns,
    })),
    existingAggregates: dto.existing_aggregates,
    reviewedAggregates: dto.reviewed_aggregates,
    reconciliationDecisionAccepted:
      dto.reconciliation_decision_accepted === true,
  };
}

/**
 * FR-003 / US-85.3 review gate: the proposal is DTO-validated, then
 * migrationScopeSafe; any violation rejects before schema execution.
 */
export function reviewTertiaryAttendanceMigration(
  proposal: unknown,
): MigrationScopeVerdict {
  const dto = plainToInstance(
    TertiaryAttendanceMigrationProposalDto,
    proposal ?? {},
  );
  const errors = validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  const verdict: MigrationScopeVerdict =
    errors.length > 0
      ? {
          safe: false,
          code: ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED,
          violations: ['proposal.invalid'],
        }
      : migrationScopeSafe(migrationProposalFromDto(dto));
  if (!verdict.safe) {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED,
      'Migration proposal rejected before schema execution',
      { violations: verdict.violations },
    );
  }
  return verdict;
}

export function draftBatchView(
  b: { offeringId: string; periodId: string; timetableVersion: number },
  batchId: string,
  replayed: boolean,
) {
  return {
    batch_id: batchId,
    offering_id: b.offeringId,
    period_id: b.periodId,
    timetable_version: b.timetableVersion,
    status: 'draft' as const,
    replayed,
  };
}

export function notFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
}

/**
 * FR-008 draft, after admission: helper outcome (replay / idempotency conflict /
 * version conflict / create), then FR-004 validation, then the store write.
 */
export async function draftBatchFlow(
  store: TertiaryAttendanceStore,
  actor: TertiaryAttendanceActor,
  dto: TertiaryAttendanceSessionBatchDraftDto,
  key: string,
): Promise<TertiaryAttendanceSessionBatchResponseDto> {
  const sessions = draftSessionsFromDto(dto);
  const request: BatchRequest = {
    idempotencyKey: key,
    offeringId: dto.offering_id,
    periodId: dto.period_id,
    timetableVersion: dto.timetable_version,
    payloadDigest: tertiaryAttendanceDigest('draft', dto),
  };
  const { scope } = actor;
  await assertAssignmentsHeld(
    store,
    scope,
    dto.offering_id,
    sessions.map((s) => s.staffAssignmentId),
    actor.actorId,
  );
  const existing = await store.findBatchByKey(scope, dto.offering_id, key);
  const current = await store.currentTimetableVersion(
    scope,
    dto.offering_id,
    dto.period_id,
  );
  // A missing timetable version never equals the request: explicit conflict.
  const outcome = assertBatchOutcome(
    batchPublicationOutcome(request, existing, current ?? Number.NaN),
  );
  if (outcome.kind === 'replay') {
    return draftBatchView(existing ?? request, outcome.batchId, true);
  }
  await assertSessionVersionsValid(
    store,
    scope,
    dto.offering_id,
    dto.period_id,
    sessions,
  );
  const created = await store.createDraftBatch(scope, dto.offering_id, {
    ...request,
    intentId: dto.intent_id,
    createdBy: actor.actorId,
    sessions,
  });
  return draftBatchView(created, created.batchId, false);
}

/**
 * FR-008 publish, after admission: a replay returns the original identity; a
 * changed timetable (or a draft for another version) is an explicit version
 * conflict; sessions are revalidated; the prior live version is retained as
 * superseded and the store compare-and-sets on it.
 */
export async function publishBatchFlow(
  store: TertiaryAttendanceStore,
  actor: TertiaryAttendanceActor,
  batchId: string,
  dto: TertiaryAttendanceSessionBatchPublishDto,
  key: string,
): Promise<TertiaryAttendancePublicationResponseDto> {
  const { scope } = actor;
  const batch = await store.findBatch(scope, batchId);
  if (!batch) throw notFound();
  await assertAssignmentsHeld(
    store,
    scope,
    batch.offeringId,
    batch.sessions.map((s) => s.staffAssignmentId),
    actor.actorId,
  );
  const request = publicationRequest(batch, dto, key);
  const existing = await store.findPublicationByKey(scope, batchId, key);
  const current = await store.currentTimetableVersion(
    scope,
    batch.offeringId,
    batch.periodId,
  );
  const effective =
    batch.timetableVersion === dto.timetable_version ? current : null;
  const outcome = assertBatchOutcome(
    batchPublicationOutcome(request, existing, effective ?? Number.NaN),
  );
  if (outcome.kind === 'replay') {
    return {
      batch_id: outcome.batchId,
      publication_version: null,
      status: 'published',
      superseded_version: null,
      replayed: true,
    };
  }
  await assertSessionVersionsValid(
    store,
    scope,
    batch.offeringId,
    batch.periodId,
    batch.sessions,
  );
  const versions = await store.publicationVersions(
    scope,
    batch.offeringId,
    batch.periodId,
  );
  const { lineage, live } = nextPublicationLineage(versions, batchId);
  const committed = await store.commitPublication(scope, batchId, {
    idempotencyKey: key,
    intentId: dto.intent_id,
    payloadDigest: request.payloadDigest,
    publisherId: actor.actorId,
    versions: lineage,
    expectedLiveVersion: live?.version ?? null,
  });
  return {
    batch_id: committed.batchId,
    publication_version: committed.version,
    status: 'published',
    superseded_version: live?.version ?? null,
    replayed: false,
  };
}
