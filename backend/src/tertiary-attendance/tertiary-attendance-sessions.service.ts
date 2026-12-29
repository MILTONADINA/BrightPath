import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  TertiaryAttendancePublicationResponseDto,
  TertiaryAttendanceSessionBatchDraftDto,
  TertiaryAttendanceSessionBatchPublishDto,
  TertiaryAttendanceSessionBatchResponseDto,
} from './dto/session-batch.dto';
import type {
  TertiaryAttendanceSessionCorrectionDto,
  TertiaryAttendanceSessionVersionDto,
} from './dto/session-correction.dto';
import type {
  TertiaryAttendanceRosterQueryDto,
  TertiaryAttendanceRosterResponseDto,
  TertiaryAttendanceSessionPageDto,
  TertiaryAttendanceSessionsQueryDto,
  TertiaryAttendanceSessionViewDto,
} from './dto/session-query.dto';
import { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import { assertSessionLecturer } from './tertiary-attendance-lecturer.helper';
import { correctSession } from './tertiary-attendance-lifecycle.helper';
import type { MigrationScopeVerdict } from './tertiary-attendance-migration-scope.helper';
import * as flow from './tertiary-attendance-sessions-flow.helper';
import { TertiaryAttendanceStore } from './tertiary-attendance-store.port';
import { attendanceUnit } from './tertiary-attendance-unit-policy.helper';

type Actor = flow.TertiaryAttendanceActor;

/**
 * Session-side operations of feature 85 (FR-001..FR-005, FR-008). Order in every
 * method: admission -> (DTO already validated) -> helper validation -> store.
 */
@Injectable()
export class TertiaryAttendanceSessionsService {
  constructor(
    private readonly admission: TertiaryAttendanceAdmissionService,
    private readonly store: TertiaryAttendanceStore,
  ) {}

  /** FR-008 draft: idempotent per (scope, offering, Idempotency-Key). */
  draftBatch(
    actor: Actor,
    dto: TertiaryAttendanceSessionBatchDraftDto,
    rawKey?: string,
  ): Promise<TertiaryAttendanceSessionBatchResponseDto> {
    this.admission.assertAdmitted('tertiary.attendance.session.publish', actor);
    const key = flow.requireTertiaryAttendanceIdempotencyKey(rawKey);
    return flow.draftBatchFlow(this.store, actor, dto, key);
  }

  /** FR-008 publish: replay, explicit version conflict, prior version retained. */
  publishBatch(
    actor: Actor,
    batchId: string,
    dto: TertiaryAttendanceSessionBatchPublishDto,
    rawKey?: string,
  ): Promise<TertiaryAttendancePublicationResponseDto> {
    this.admission.assertAdmitted('tertiary.attendance.session.publish', actor);
    const key = flow.requireTertiaryAttendanceIdempotencyKey(rawKey);
    return flow.publishBatchFlow(this.store, actor, batchId, dto, key);
  }

  /** Only the current published version is listed; keyset, default 25, max 100. */
  async listSessions(
    actor: Actor,
    query: TertiaryAttendanceSessionsQueryDto,
  ): Promise<TertiaryAttendanceSessionPageDto> {
    this.admission.assertAdmitted('tertiary.attendance.roster.read', actor);
    const limit = flow.boundedTertiaryAttendanceLimit(query.limit);
    const page = await this.store.listPublishedSessions(
      actor.scope,
      actor.actorId,
      { offeringId: query.offering_id, after: query.after, limit },
    );
    const data = page.items
      .map(flow.visibleSessionView)
      .filter((v): v is TertiaryAttendanceSessionViewDto => v !== null);
    const next_cursor = page.nextCursor;
    return {
      pagination: 'LIVE_KEYSET',
      data,
      meta: { limit, has_more: next_cursor !== null, next_cursor },
    };
  }

  /** FR-005: policy-governed transition; history is append-only. */
  async correctSession(
    actor: Actor,
    sessionId: string,
    dto: TertiaryAttendanceSessionCorrectionDto,
    rawKey?: string,
  ): Promise<TertiaryAttendanceSessionVersionDto> {
    this.admission.assertAdmitted('tertiary.attendance.session.correct', actor);
    flow.requireTertiaryAttendanceIdempotencyKey(rawKey);
    const { scope } = actor;
    await assertSessionLecturer(this.store, scope, sessionId, actor.actorId);
    const history = await this.store.sessionHistory(scope, sessionId);
    if (history.length === 0) throw flow.notFound();
    const policy = await this.store.sessionTransitionPolicy(scope, sessionId);
    const result = correctSession(policy, history, {
      actorId: actor.actorId,
      reason: dto.reason,
      toState: dto.to_state,
      nowIso: new Date().toISOString(),
    });
    if (!result.verdict.allowed) {
      throw new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID,
        'The session policy does not allow this transition',
      );
    }
    const next = result.history[result.history.length - 1];
    const saved = await this.store.appendSessionVersion(
      scope,
      sessionId,
      next,
      next.supersedesVersion ?? 0,
    );
    return flow.sessionVersionView(saved, result.history.length);
  }

  /** FR-002: roster and policy version stamped; unit and denominator from the exact policy. */
  async openRoster(
    actor: Actor,
    sessionId: string,
    query: TertiaryAttendanceRosterQueryDto,
  ): Promise<TertiaryAttendanceRosterResponseDto> {
    this.admission.assertAdmitted('tertiary.attendance.roster.read', actor);
    const limit = flow.boundedTertiaryAttendanceLimit(query.limit);
    const src = await this.store.sessionRoster(
      actor.scope,
      sessionId,
      actor.actorId,
      { after: query.after, limit },
    );
    if (!src) throw flow.notFound();
    const learners = src.registrations.map((r) =>
      flow.rosterLearnerView(
        r.learnerId,
        attendanceUnit(src.policy, r, src.scheduled),
      ),
    );
    const next_cursor = src.nextCursor;
    return {
      pagination: 'LIVE_KEYSET',
      session_id: src.sessionId,
      roster_version: src.rosterVersion,
      policy_id: src.policy?.policyId ?? null,
      policy_version: src.policy?.version ?? null,
      learners,
      meta: { limit, has_more: next_cursor !== null, next_cursor },
    };
  }

  /** FR-003 internal review gate (the spec names no route): rejects before schema execution. */
  reviewMigrationProposal(proposal: unknown): MigrationScopeVerdict {
    return flow.reviewTertiaryAttendanceMigration(proposal);
  }
}
